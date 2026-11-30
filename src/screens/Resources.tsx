import { useApp } from '../core/app'
import { RESOURCES, type Resource } from '../content/resources'
import { LANG_META } from '../content/languages'
import { Card, Header, Page, Pill } from '../ui/kit'
import { LangSwitch } from '../ui/LangSwitch'

export default function Resources() {
  const { lang } = useApp()
  return (
    <>
      <Header title="Библиотека материалов" sub="проверено 30.11.2026" back right={<LangSwitch />} />
      <Page className="space-y-5">
        <Section title={LANG_META[lang].name} list={RESOURCES[lang]} />
        <Section title="Для всех языков" list={RESOURCES.all} />
        <p className="text-xs text-mute">Только существующие ресурсы. Учебники приведены без ссылок. Каналы YouTube открываются через поиск, чтобы ссылка не устарела.</p>
      </Page>
    </>
  )
}

function Section({ title, list }: { title: string; list: Resource[] }) {
  return (
    <section>
      <h2 className="mb-2 font-semibold">{title}</h2>
      <div className="space-y-2">
        {list.map((r) => (
          <Card key={r.title}>
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                {r.url ? <a href={r.url} target="_blank" rel="noreferrer" className="font-medium text-accent underline-offset-2 hover:underline">{r.title}</a> : <p className="font-medium">{r.title}</p>}
                <p className="mt-1 text-sm">{r.why}</p>
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5"><Pill>{r.kind}</Pill><Pill tone="accent">{r.levels}</Pill><Pill>{r.skill}</Pill>{r.free ? <Pill tone="good">бесплатно</Pill> : <Pill tone="warn">платно/частично</Pill>}</div>
          </Card>
        ))}
      </div>
    </section>
  )
}
