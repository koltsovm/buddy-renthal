import "./LandingPage.css";

import { ArrowDown, ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";

import RegisterDialog from "./RegisterDialog";

const stages = [
  {
    photo: "/images/quad.webp",
    group: "Лесная тропа",
    title: "Соберите свою группу",
    text: "Договоритесь с друзьями, добавьте технику и отправьте им ссылку-приглашение.",
  },
  {
    photo: "/images/boat.webp",
    group: "У причала",
    title: "Выберите время",
    text: "Откройте общий календарь и забронируйте свободный слот для поездки.",
  },
  {
    photo: "/images/snowmobile.webp",
    group: "Северный склон",
    title: "Запишите моточасы",
    text: "После поездки зафиксируйте фактические часы работы техники.",
  },
  {
    photo: "/images/jetski.webp",
    group: "Тихая бухта",
    title: "Записывайте расходы",
    text: "Записывайте затраты на топливо, обслуживание и хранение в группе.",
  },
];

function Scene({ index }: { index: number }) {
  return (
    <div className="rl-preview">
      <div className="rl-preview-top">
        <span className="rl-mark">Б</span>
        <strong>{stages[index].group}</strong>
        <small>Пример</small>
      </div>
      <div className="rl-preview-body">
        {index === 0 && (
          <>
            <h3>Группа собственников</h3>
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

export default function LandingPage({
  authenticated,
}: {
  authenticated: boolean;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const registrationOpen = location.pathname === "/register";
  const closeRegistration = () => navigate("/", { replace: true });
  const section = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const progress = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const update = () => {
      const element = section.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const distance = Math.max(1, rect.height - window.innerHeight);
      if (progress.current)
        progress.current.style.transform = `scaleX(${Math.min(1, Math.max(0, -rect.top / distance))})`;
      setActive(
        Math.min(
          stages.length - 1,
          Math.max(0, Math.floor((-rect.top / distance) * stages.length)),
        ),
      );
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  if (authenticated && registrationOpen)
    return <Navigate to="/profile" replace />;
  const stage = stages[active];
  const destination = authenticated ? "/profile" : "/register";
  return (
    <div className="rental-landing">
      <header className="rl-header">
        <Link to="/" className="rl-brand">
          <span className="rl-mark">Б</span> Братский прокат
        </Link>
        <nav aria-label="Навигация">
          {!authenticated && (
            <Link to="/login" className="rl-login">
              Войти
            </Link>
          )}
          <Link to={destination} className="rl-nav-cta">
            {authenticated ? "Личный кабинет" : "Регистрация"}
          </Link>
        </nav>
      </header>
      <main>
        <section className="rl-hero">
          <div className="rl-hero-content">
            <p className="rl-kicker">Для владельцев техники</p>
            <h1>
              Техника ждёт.
              <br />
              <em>Поехали.</em>
            </h1>
            <p className="rl-intro">
              Эндуро, квадроцикл, снегоход или лодка простаивают? Договоритесь с
              друзьями и пользуйтесь техникой вместе.
            </p>
          </div>
          <a className="rl-scroll" href="#how-it-works">
            <span>
              <ArrowDown size={18} />
            </span>{" "}
            Как это работает
          </a>
        </section>
        <section
          id="how-it-works"
          ref={section}
          className="rl-story"
          aria-label="Как это работает"
        >
          <div className="rl-story-inner">
            {stages.map((item, index) => (
              <img
                key={item.photo}
                className="rl-story-photo"
                src={item.photo}
                alt=""
                loading="lazy"
                data-active={index === active}
              />
            ))}
            <div className="rl-story-copy">
              <p className="rl-kicker">Как это работает</p>
              <h2>{stage.title}</h2>
              <p>{stage.text}</p>
              <div className="rl-progress" aria-label="Этапы">
                <div className="rl-progress-track" aria-hidden="true">
                  <div ref={progress} />
                </div>
                {stages.map((item, index) => (
                  <button
                    type="button"
                    key={item.title}
                    onClick={() => {
                      const el = section.current;
                      if (el)
                        window.scrollTo({
                          top:
                            window.scrollY +
                            el.getBoundingClientRect().top +
                            ((el.offsetHeight - window.innerHeight) *
                              (index + 0.1)) /
                              stages.length,
                          behavior: "auto",
                        });
                    }}
                    aria-label={item.title}
                    aria-current={index === active ? "step" : undefined}
                  >
                    0{index + 1}
                  </button>
                ))}
              </div>
            </div>
            <div className="rl-scenes">
              {stages.map((item, index) => (
                <div
                  key={item.title}
                  className={
                    index === active ? "rl-scene is-active" : "rl-scene"
                  }
                  aria-hidden={index !== active}
                >
                  <Scene index={index} />
                </div>
              ))}
            </div>
          </div>
          <ol className="rl-reduced-stages">
            {stages.map((item, index) => (
              <li key={item.title}>
                <img
                  className="rl-static-photo"
                  src={item.photo}
                  alt=""
                  loading="lazy"
                />
                <h3>{item.title}</h3>
                <p>{item.text}</p>
                <Scene index={index} />
              </li>
            ))}
          </ol>
        </section>
        <section className="rl-end">
          <p className="rl-kicker">Начните с друзей</p>
          <h2>Пора выезжать.</h2>
          <Link to={destination} className="rl-primary">
            {authenticated ? "Личный кабинет" : "Зарегистрироваться"}{" "}
            <ArrowRight size={19} />
          </Link>
        </section>
      </main>
      <footer className="rl-footer">Братский прокат</footer>
      {registrationOpen && <RegisterDialog onClose={closeRegistration} />}
    </div>
  );
}
