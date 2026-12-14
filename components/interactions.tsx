const steps = [
  {
    icon: "👆",
    title: "点一下",
    desc: "单击桌宠，它会做一个动作并冒一句台词。当天第一次点它，会先跟你打个招呼。",
  },
  {
    icon: "✋",
    title: "摸头",
    desc: "双击或按住 1.2 秒，它会脸红；双击动作可以在「设置 → 行为」里改成招手。",
  },
  {
    icon: "🖱️",
    title: "右键打开快捷面板",
    desc: "说句话、招手、摸头、伸懒腰、隐藏，还能一键换性格、静音、勿扰、打开控制中心。",
  },
  {
    icon: "✊",
    title: "按住拖动",
    desc: "把它拖到屏幕任意位置；拖到边缘会被轻轻夹住，不会丢到看不见的地方。",
  },
  {
    icon: "😴",
    title: "安静一会儿",
    desc: "30 秒没互动它会睡着，点一下醒过来伸个懒腰。默认静音、默认不主动说话。",
  },
  {
    icon: "😤",
    title: "1.2 秒内连点三下",
    desc: "它会有点生气。想换个脾气？右键面板或设置里都能切换三套性格。",
  },
];

export function Interactions() {
  return (
    <section id="how-to" className="px-5 py-20 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          怎么玩
        </h2>
        <p className="mt-3 max-w-xl text-zinc-600 dark:text-zinc-400">
          点它、摸它、拖它。所有动作都藏在这几个手势里，不需要记快捷键。
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map((step) => (
            <div
              key={step.title}
              className="rounded-2xl border border-zinc-200 p-5 transition-colors hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700"
            >
              <div className="text-2xl" aria-hidden>
                {step.icon}
              </div>
              <h3 className="mt-3 font-medium">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {step.desc}
              </p>
            </div>
          ))}
        </div>

        <p className="mt-8 text-sm text-zinc-500 dark:text-zinc-500">
          托盘里还有「显示 / 隐藏」「把桌宠叫回屏幕」「性能信息」和「退出」；
          更细的设置都在控制中心的 6 个 tab 里。
        </p>
      </div>
    </section>
  );
}
