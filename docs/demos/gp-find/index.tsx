import { Button, Collapse, Field, Stage, States, type Act } from '../../kit'
import { Ico, ICON, Shell } from '../gp-shared/shell'
import '../gp-shared/gp.css'

// AI로 논문 찾기: describe what to read, three papers come back with a reason
// each, and 서재에 담기 turns into 담았어요 on the one picked.
type S = { draft: string; sent: boolean; hits: number; added: boolean; fade: boolean }
const Q = '긴 문맥 모델을 가볍게 만드는 논문 찾아줘'
const initial: S = { draft: '', sent: false, hits: 0, added: false, fade: false }
const POSTER: S = { draft: '', sent: true, hits: 2, added: true, fade: false }
const REST = { x: 640, y: 470 }

const HITS = [
  { t: 'Sparse Retrieval Heads for Long-Context Language Models', m: 'Lin, Okafor · 2025', w: '검색 헤드만 전체 문맥을 읽게 해 메모리를 4.1배 줄여요.' },
  { t: 'Windowed Attention Is Mostly Enough', m: 'Brandt et al. · 2024', w: '지역 창만으로 대부분의 정확도를 지키는 근거를 보여 줘요.' },
]

async function script(a: Act<S>) {
  await a.wait(900)
  await a.move('input')
  await a.click()
  a.mark('type')
  await a.type('draft', Q, { interval: 40 })
  await a.wait(350)
  await a.key('enter')
  await a.set({ sent: true, draft: '' })
  await a.wait(900)
  a.mark('hits')
  for (let i = 1; i <= 2; i++) {
    await a.set({ hits: i })
    await a.wait(380)
  }
  await a.wait(900)
  await a.move('add-0')
  await a.click()
  await a.set({ added: true })
  a.mark('added')
  await a.move('rest')
  await a.wait(3000)
  await a.set({ fade: true })
  await a.wait(350)
  await a.snap({ ...initial, fade: true })
  await a.set({ fade: false })
  await a.wait(500)
}

export default function GpFind() {
  return (
    <Stage width={880} height={500} initial={initial} poster={POSTER} script={script} accent="#090b0c" cursor={{ at: REST }} className="gp">
      {(s) => (
        <>
          <Shell rail="ai" doc={false}>
            <div className="gl-main" style={{ opacity: s.fade ? 0 : 1, transition: 'opacity .3s' }}>
              <div className="gl-log" style={{ paddingTop: 18 }}>
                <Collapse open={!s.sent}>
                  <div className="gl-empty">
                    <div className="gl-empty__t">읽고 싶은 논문을 말해 보세요</div>
                    <div className="gl-empty__s">주제를 적으면 AI가 논문을 찾아 줘요</div>
                  </div>
                </Collapse>
                <Collapse open={s.sent}><div className="gl-me" style={{ marginBottom: 10 }}>{Q}</div></Collapse>
                <Collapse open={s.hits > 0}>
                  <div className="gl-says" style={{ marginBottom: 10 }}>이 주제로 읽어 볼 만한 논문 두 편이에요.</div>
                </Collapse>
                {HITS.map((h, i) => (
                  <Collapse key={i} open={s.hits > i}>
                    <div className="gl-hit" style={{ marginBottom: 10 }}>
                      <div className="gl-hit__body">
                        <div className="gl-hit__title">{h.t}</div>
                        <p className="gl-hit__meta">{h.m}</p>
                        <p className="gl-hit__why">{h.w}</p>
                      </div>
                      {i === 0 ? (
                        <Button className="gl-add" size="small" variant={s.added ? 'tertiary' : 'primary'} data-target="add-0">
                          <States value={s.added ? 'done' : 'add'} states={{ add: '서재에 담기', done: '담았어요' }} />
                        </Button>
                      ) : (
                        <Button className="gl-add" size="small" variant="secondary">서재에 담기</Button>
                      )}
                    </div>
                  </Collapse>
                ))}
              </div>
              <div className="gl-compose">
                <Field
                  value={s.draft}
                  placeholder="읽고 싶은 주제를 말해 보세요"
                  focused={!s.sent}
                  box={{ 'data-target': 'input', 'data-cursor': 'ibeam' } as never}
                  trailing={<span className="gp-iconbtn" style={{ background: 'var(--gp-fill-2)' }}><Ico d={ICON.send} size={14} /></span>}
                />
              </div>
            </div>
          </Shell>
          <span data-target="rest" style={{ position: 'absolute', left: REST.x, top: REST.y }} />
        </>
      )}
    </Stage>
  )
}
