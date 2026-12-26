import "./LandingPage.css";

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  User2,
} from "lucide-react";
import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";

import { useInviteHash } from "@/features/groups/invite";

import Brand from "./Brand";
import RegisterDialog from "./RegisterDialog";

const stages = [
  {
    photo: "/images/quad.webp",
    vehicle: "Квадроцикл",
    group: "Лесная тропа",
    title: "Соберите свою группу",
    text: "Договоритесь с друзьями, добавьте технику и отправьте им ссылку-приглашение.",
  },
  {
    photo: "/images/boat.webp",
    vehicle: "Лодка",
    group: "У причала",
    title: "Выберите время",
    text: "Откройте общий календарь и забронируйте свободный слот для поездки.",
  },
  {
    photo: "/images/snowmobile.webp",
    vehicle: "Снегоход",
    group: "Северный склон",
    title: "Запишите моточасы",
    text: "После поездки зафиксируйте фактические часы работы техники.",
  },
  {
    photo: "/images/jetski.webp",
    vehicle: "Гидроцикл",
    group: "Тихая бухта",
    title: "Записывайте расходы",
    text: "Записывайте затраты на топливо, обслуживание и хранение в группе.",
  },
];

function Scene({ index }: { index: number }) {
  return (
    <div className="rl-preview">
      <div className="rl-preview-top">
        <img src="/mark.svg" width="32" alt="" />
        <strong>{stages[index].group}</strong>
        <small>Пример</small>
      </div>
      <div className="rl-preview-body">
        {index === 0 && (
          <>
            <h3>Участники группы</h3>
            <p className="rl-ui-muted">Квадроцикл</p>
            <div className="rl-ui-row">
              <span>Алексей</span>
              <b>Владелец</b>
            </div>
            <div className="rl-ui-row">
              <span>Дмитрий</span>
              <b>Участник</b>
            </div>
            <div className="rl-ui-row">
              <span>Приглашение</span>
              <b>Ссылка готова</b>
            </div>
          </>
        )}
        {index === 1 && (
          <>
            <h3>Календарь</h3>
            <p className="rl-ui-muted">Моторная лодка · 12–18 мая</p>
            <div className="rl-week">
              {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((day, i) => (
                <div
                  key={day}
                  className={i === 5 ? "rl-booked-day" : undefined}
                >
                  <span>{day}</span>
                  <strong>{12 + i}</strong>
                </div>
              ))}
            </div>
            <div className="rl-ui-row rl-booking">
              <span>17 мая · 10:00</span>
              <b>Дмитрий</b>
            </div>
          </>
        )}
        {index === 2 && (
          <>
            <h3>Журнал выездов</h3>
            <p className="rl-ui-muted">Снегоход</p>
            <div className="rl-ui-row">
              <span>Дмитрий · 17 января</span>
              <b>4 моточаса</b>
            </div>
            <div className="rl-ui-row">
              <span>Алексей · 10 января</span>
              <b>2 моточаса</b>
            </div>
          </>
        )}
        {index === 3 && (
          <>
            <h3>Журнал расходов</h3>
            <p className="rl-ui-muted">Гидроцикл · 17 июля</p>
            <div className="rl-ui-row">
              <span>Топливо · Дмитрий</span>
              <b>1 850 ₽</b>
            </div>
            <p className="rl-ui-muted">Запись сохранена</p>
          </>
        )}
      </div>
    </div>
  );
}

const vehicles = [
  { photo: "/images/enduro.webp", vehicle: "Эндуро" },
  ...stages,
];

function Hero() {
  const [selected, setSelected] = useState(0);
  const move = (offset: number) =>
    setSelected(
      (current) => (current + offset + vehicles.length) % vehicles.length,
    );
  return (
    <section className="rl-hero" aria-label="Совместное использование техники">
      <div className="rl-backdrop">
        {vehicles.map(({ photo }, index) => (
          <img
            key={photo}
            src={photo}
            alt=""
            data-active={index === selected}
          />
        ))}
      </div>
      <div className="rl-hero-content">
        <h1>
          Техника ждёт.
          <br />
          <em>Поехали.</em>
        </h1>
        <p className="rl-intro">
          Пользуйтесь техникой вместе с друзьями. Планируйте поездки в общем
          календаре, ведите учёт моточасов и расходов.
        </p>
        <a className="rl-primary" href="#how-it-works">
          Как это работает <ArrowDown size={20} aria-hidden="true" />
        </a>
      </div>
      <div className="rl-gallery" role="group" aria-label="Виды техники">
        <div className="rl-thumbnails">
          <span
            className="rl-selection"
            aria-hidden="true"
            style={{
              transform: `translateX(calc(${selected} * (100% + var(--gap))))`,
            }}
          />
          {vehicles.map(({ photo, vehicle }, index) => (
            <button
              type="button"
              key={photo}
              aria-label={vehicle}
              aria-pressed={selected === index}
              onClick={() => setSelected(index)}
            >
              <img src={photo} alt="" />
            </button>
          ))}
        </div>
        <div className="rl-controls">
          <span aria-live="polite" aria-atomic="true">
            <span key={selected}>{vehicles[selected].vehicle}</span>
          </span>
          <button
            type="button"
            aria-label="Предыдущее фото"
            onClick={() => move(-1)}
          >
            <ArrowLeft size={22} />
          </button>
          <button
            type="button"
            aria-label="Следующее фото"
            onClick={() => move(1)}
          >
            <ArrowRight size={22} />
          </button>
        </div>
      </div>
    </section>
  );
}

function Guide() {
  const [active, setActive] = useState(0);
  return (
    <section
      id="how-it-works"
      className="rl-story"
      aria-labelledby="guide-title"
    >
      <div>
        <h2 id="guide-title">Как это работает</h2>
        <ol>
          {stages.map(({ title, text }, index) => (
            <li key={title}>
              <h3>
                <button
                  type="button"
                  aria-pressed={index === active}
                  aria-controls="guide-example"
                  onClick={() => setActive(index)}
                >
                  <span aria-hidden="true">0{index + 1}</span>
                  {title}
                  <ArrowUpRight aria-hidden="true" size={22} />
                </button>
              </h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </div>
      <div id="guide-example" aria-live="polite" aria-atomic="true">
        <div className="rl-scene" key={active}>
          <img src={stages[active].photo} alt="" />
          <Scene index={active} />
        </div>
      </div>
    </section>
  );
}

export default function LandingPage({
  authenticated,
}: {
  authenticated: boolean;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const invite = useInviteHash();
  const registrationOpen = location.pathname === "/register";
  const closeRegistration = () => navigate("/", { replace: true });
  if (authenticated && registrationOpen)
    return <Navigate to={"/profile" + invite} replace />;
  const destination = authenticated ? "/profile" : "/register";
  return (
    <div className="rental-landing">
      <header className="rl-header">
        <Brand />
        <nav aria-label="Навигация">
          {!authenticated && (
            <Link to="/login" className="rl-login">
              <User2 size={18} aria-hidden="true" /> Войти
            </Link>
          )}
          <Link to={destination} className="rl-nav-cta">
            {authenticated ? "Личный кабинет" : "Регистрация"}
            <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
        </nav>
      </header>
      <main>
        <Hero />
        <Guide />
        <section className="rl-end">
          <h2>Пора выезжать.</h2>
          <Link to={destination} className="rl-primary">
            {authenticated ? "Личный кабинет" : "Зарегистрироваться"}
            <ArrowRight size={19} aria-hidden="true" />
          </Link>
        </section>
      </main>
      <footer className="rl-footer">
        <Brand />
      </footer>
      {registrationOpen && <RegisterDialog onClose={closeRegistration} />}
    </div>
  );
}
