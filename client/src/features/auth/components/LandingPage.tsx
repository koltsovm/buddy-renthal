import { Clock, DollarSign, History, Map } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const features = [
  {
    icon: Map,
    title: "Календарь бронирований",
    description:
      "Выбирайте дату, время и единицу техники в общем календаре группы.",
  },
  {
    icon: Clock,
    title: "Учёт мото-часов",
    description:
      "Фиксируйте фактически отработанные часы за каждым участником.",
  },
  {
    icon: DollarSign,
    title: "Разделение расходов",
    description:
      "Вводите затраты на топливо, обслуживание, хранение и делите их между участниками.",
  },
  {
    icon: History,
    title: "История использования",
    description:
      "Смотрите лог: кто, когда, какую технику и сколько времени использовал.",
  },
];

const steps = [
  {
    number: "01",
    title: "Создайте группу",
    description:
      "Зарегистрируйтесь, создайте группу собственников и пригласите участников по ссылке.",
  },
  {
    number: "02",
    title: "Добавьте технику",
    description:
      "Занесите мотоциклы, лодки, квадроциклы и другую технику в общий каталог группы.",
  },
  {
    number: "03",
    title: "Бронируйте и делите расходы",
    description:
      "Бронируйте слот в календаре, фиксируйте мото-часы и разделяйте затраты между участниками.",
  },
];

export default function LandingPage({
  authenticated,
}: {
  authenticated: boolean;
}) {
  const navigate = useNavigate();

  return (
    <div className="bg-background text-foreground min-h-screen">
      <nav className="bg-background/95 border-border sticky top-0 z-50 border-b backdrop-blur">
        <div className="container mx-auto flex h-16 items-center justify-between px-6">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 font-bold text-white">
              B
            </div>
            <span className="text-xl font-bold tracking-tight">
              Братский прокат
            </span>
          </div>
          <div className="flex items-center gap-4">
            {authenticated ? (
              <Button size="sm" onClick={() => navigate("/profile")}>
                Личный кабинет
              </Button>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => navigate("/login")}
                >
                  Войти
                </Button>
                <Button
                  size="sm"
                  className="hidden sm:inline-flex"
                  onClick={() => navigate("/register")}
                >
                  Зарегистрироваться
                </Button>
              </>
            )}
          </div>
        </div>
      </nav>

      <main>
        <section className="overflow-hidden px-6 py-24">
          <div className="container mx-auto">
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <div className="max-w-lg space-y-6">
                <h1 className="text-4xl font-bold leading-tight tracking-tight lg:text-6xl">
                  Совместное владение техникой
                  <br />
                  без лишних хлопот
                </h1>
                <p className="text-muted-foreground max-w-xl text-lg leading-relaxed">
                  Бронируйте мотоциклы, лодки и квадроциклы в общем календаре,
                  ведите учёт мото-часов и делите расходы внутри закрытой группы
                  собственников.
                </p>
                <div className="flex flex-col gap-4 pt-4 sm:flex-row">
                  {authenticated ? (
                    <Button
                      size="lg"
                      className="w-full sm:w-auto"
                      onClick={() => navigate("/profile")}
                    >
                      Личный кабинет
                    </Button>
                  ) : (
                    <>
                      <Button
                        size="lg"
                        className="w-full sm:w-auto"
                        onClick={() => navigate("/login")}
                      >
                        Войти
                      </Button>
                      <Button
                        size="lg"
                        variant="outline"
                        className="w-full sm:w-auto"
                        onClick={() => navigate("/register")}
                      >
                        Зарегистрироваться
                      </Button>
                    </>
                  )}
                </div>
              </div>

              <div className="hidden lg:block">
                <Card className="p-8">
                  <CardHeader>
                    <CardTitle className="text-left">Ваша группа</CardTitle>
                    <CardDescription className="text-left">
                      Управляйте техникой и бронями вместе с близкими
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="flex items-center gap-4 text-sm">
                      <Map className="text-muted-foreground h-5 w-5" />
                      <span>Участники группы</span>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <div className="bg-muted text-muted-foreground flex h-5 w-5 items-center justify-center rounded-full">
                        <span className="text-[10px]">+</span>
                      </div>
                      <span>Техника в каталоге</span>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <Clock className="text-muted-foreground h-5 w-5" />
                      <span>Активные бронирования</span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        <section className="border-border border-y px-6 py-24">
          <div className="container mx-auto">
            <div className="mb-16 text-center">
              <h2 className="text-2xl font-semibold tracking-tight">
                Возможности
              </h2>
              <p className="text-muted-foreground mt-4">
                всё необходимое для совместного использования техники
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {features.map((feature) => (
                <Card key={feature.title}>
                  <CardHeader>
                    <div className="bg-muted text-muted-foreground mb-4 flex h-10 w-10 items-center justify-center rounded-lg">
                      <feature.icon className="h-5 w-5" />
                    </div>
                    <CardTitle>{feature.title}</CardTitle>
                    <CardDescription>{feature.description}</CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="px-6 py-24">
          <div className="container mx-auto">
            <div className="grid items-center gap-16 lg:grid-cols-2">
              <div className="space-y-8">
                <h2 className="text-2xl font-semibold tracking-tight">
                  Как это работает
                </h2>
                <div className="space-y-6">
                  {steps.map((step) => (
                    <div key={step.title} className="flex gap-4">
                      <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                        {step.number}
                      </div>
                      <div>
                        <h3 className="font-semibold">{step.title}</h3>
                        <p className="text-muted-foreground text-sm">
                          {step.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="hidden lg:block">
                <Card className="overflow-hidden p-0">
                  <div className="bg-muted flex aspect-video items-center justify-center">
                    <div className="text-muted-foreground">
                      Здесь будет превью интерфейса
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-border border-t px-6 py-10">
        <div className="container mx-auto flex flex-col items-center justify-between gap-4 md:flex-row">
          <div className="flex items-center gap-2 text-sm">
            <div className="flex h-6 w-6 items-center justify-center rounded bg-blue-600 text-xs font-bold text-white">
              B
            </div>
            <span className="font-semibold">Братский прокат</span>
          </div>
          <p className="text-muted-foreground text-sm">
            Совместное владение техникой для закрытых групп собственников
          </p>
        </div>
      </footer>
    </div>
  );
}
