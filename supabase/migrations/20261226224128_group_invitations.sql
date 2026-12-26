-- Only authenticated callers can reach these operations. The public wrappers
-- use invoker rights; privileged transaction bodies live outside the Data API.
create schema if not exists private;
grant usage on schema private to authenticated;

create function private.create_group(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  new_group uuid;
begin
  if actor is null then raise insufficient_privilege; end if;
  insert into public.groups (name, created_by)
    values (btrim(p_name), actor) returning id into new_group;
  insert into public.group_members (group_id, user_id, role)
    values (new_group, actor, 'admin');
  return new_group;
end $$;

-- Admins can issue and revoke links, but cannot extend, reassign or reuse them.
revoke insert, update on public.group_invites from authenticated, anon, public;
grant insert (group_id, token_hash, created_by), update (revoked_at)
  on public.group_invites to authenticated;
alter policy group_invites_update on public.group_invites
  using (public.is_group_admin(group_id) and used_at is null and revoked_at is null)
  with check (public.is_group_admin(group_id) and revoked_at is not null);

create function private.group_invitation(p_token text, p_submit boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  invitation public.group_invites%rowtype;
  group_name text;
begin
  if actor is null then raise insufficient_privilege; end if;
  select * into invitation from public.group_invites
    where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') and used_at is null and revoked_at is null
    for update;
  if not found or invitation.expires_at <= clock_timestamp() then
    raise exception using errcode = 'P0002', message = 'invalid_invitation';
  end if;
  select name into strict group_name from public.groups where id = invitation.group_id;
  if p_submit then
    insert into public.group_join_requests (group_id, user_id, invite_id)
      values (invitation.group_id, actor, invitation.id);
  end if;
  -- A concurrent approval can release the pending unique index while the
  -- INSERT waits. Check the committed membership after that wait. Raising
  -- rolls back the new request without consuming this second invitation.
  if public.is_group_member(invitation.group_id) then
    raise exception using errcode = 'P0001', message = 'already_member';
  end if;
  if p_submit then
    update public.group_invites set used_at = now(), used_by = actor
      where id = invitation.id;
  end if;
  return group_name;
end $$;

create function private.decide_group_request(p_id uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  application public.group_join_requests%rowtype;
begin
  if actor is null or p_approve is null then raise insufficient_privilege; end if;
  update public.group_join_requests
    set status = case when p_approve then 'approved'::public.join_request_status
                      else 'rejected'::public.join_request_status end,
        decided_at = now(), decided_by = actor
    where id = p_id and status = 'pending' and public.is_group_admin(group_id)
    returning * into application;
  if not found then
    raise exception using errcode = 'P0002', message = 'request_unavailable';
  end if;
  if p_approve then
    insert into public.group_members (group_id, user_id, role)
      values (application.group_id, application.user_id, 'member');
  end if;
end $$;

-- Applicants need the name of the group while membership is pending.
create function private.my_group_requests()
returns table (id uuid, name text, status public.join_request_status)
language sql stable security definer set search_path = '' as $$
  select distinct on (r.group_id) r.id, g.name, r.status
  from public.group_join_requests r join public.groups g on g.id = r.group_id
  where auth.uid() is not null and r.user_id = auth.uid()
    and not public.is_group_member(r.group_id)
    and r.status in ('pending','rejected')
  order by r.group_id, r.created_at desc
$$;

create function public.create_group(p_name text) returns uuid
language sql security invoker set search_path = '' as $$
  select private.create_group(p_name)
$$;
create function public.group_invitation(p_token text, p_submit boolean) returns text
language sql security invoker set search_path = '' as $$
  select private.group_invitation(p_token, p_submit)
$$;
create function public.decide_group_request(p_id uuid, p_approve boolean) returns void
language sql security invoker set search_path = '' as $$
  select private.decide_group_request(p_id, p_approve)
$$;
create function public.my_group_requests()
returns table (id uuid, name text, status public.join_request_status)
language sql stable security invoker set search_path = '' as $$
  select * from private.my_group_requests()
$$;

revoke execute on function private.create_group(text), private.group_invitation(text, boolean),
  private.decide_group_request(uuid, boolean), private.my_group_requests(),
  public.create_group(text), public.group_invitation(text, boolean),
  public.decide_group_request(uuid, boolean), public.my_group_requests() from public, anon;
grant execute on function private.create_group(text), private.group_invitation(text, boolean),
  private.decide_group_request(uuid, boolean), private.my_group_requests(),
  public.create_group(text), public.group_invitation(text, boolean),
  public.decide_group_request(uuid, boolean), public.my_group_requests() to authenticated;
