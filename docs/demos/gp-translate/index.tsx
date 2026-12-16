import { Fragment } from 'react'
import { Bar, Button, Count, Stage, type Act } from '../../kit'
import { Shell, Sheet, TITLE_EN, TITLE_KO } from '../gp-shared/shell'
import '../gp-shared/gp.css'

// 문장 단위 번역: the abstract's translation arrives, then the pointer reads
// the PDF sentence by sentence and each sentence's Korean pair lights with it.
type S = { done: boolean; hover: number | null; active: number | null; fade: boolean }
const initial: S = { done: false, hover: null, active: null, fade: false }
const POSTER: S = { done: true, hover: null, active: 1, fade: false }
const REST = { x: 300, y: 470 }

const EN = [
  'Long-context language models spend most of their attention on tokens that never change the answer.',
  'We find that a handful of retrieval heads decide which earlier passages the model actually reads.',
  'Restricting every other head to a local window keeps 98% of long-document QA accuracy while using 4.1× less memory.',
]
const KO = [
  '긴 문맥을 다루는 언어 모델은 주의의 대부분을 답에 영향을 주지 않는 토큰에 쓴다.',
  '우리는 소수의 검색 헤드가 모델이 실제로 읽는 앞 구절을 정한다는 것을 발견했다.',
  '나머지 헤드를 모두 지역 창으로 제한해도 장문 QA 정확도의 98%를 유지하면서 메모리는 4.1배 적게 쓴다.',
]

async function script(a: Act<S>) {
  await a.wait(1100)
  await a.set({ done: true })
  a.mark('translated')
  await a.wait(1300)
  await a.move({ at: 'en-0', x: 0.55, y: 0.5 })
  await a.set({ hover: 0 })
  a.mark('hover')
  await a.wait(1500)
  await a.move({ at: 'en-1', x: 0.4, y: 0.5 })
  await a.set({ hover: 1 })
  await a.wait(1300)
  await a.click()
  await a.set({ active: 1, hover: null })
  a.mark('pinned')
  await a.wait(600)
  await a.move('rest')
  await a.wait(2200)
  await a.set({ active: null })
  await a.wait(200)
  await a.set({ fade: true })
  await a.wait(320)
  await a.snap({ ...initial, fade: true })
  await a.set({ fade: false })
  await a.wait(500)
}

const tone = (s: S, i: number) => (s.active === i ? 'active' : s.hover === i ? 'hover' : undefined)

export default function GpTranslate() {
  return (
    <Stage width={880} height={500} initial={initial} poster={POSTER} script={script} accent="#090b0c" cursor={{ at: REST }} className="gp">
      {(s) => (
        <>
          <Shell
            side={
              <div className="gp-pane" data-fade={s.fade || undefined}>
                <div className="gp-trbar">
                  <span className="gp-trbar__label">원문에 충실한 번역</span>
                  <span className="gp-progress">
                    <span className="gp-progress__bar"><i style={{ transform: `scaleX(${s.done ? 3 / 9 : 2 / 9})` }} /></span>
                    <span className="gp-progress__count"><Count value={s.done ? 3 : 2} />/9</span>
                  </span>
                  <Button size="small" variant="tertiary">멈추기</Button>
                </div>
                <article className="gp-trlist">
                  <div className="gp-tu-title">{TITLE_KO}</div>
                  <div className="gp-tu-label">초록</div>
                  <div className="gp-tu" data-done={s.done || undefined}>
                    <div className="gp-tu__text"><span>
                      {KO.map((t, i) => (
                        <Fragment key={i}><span className="gp-s" data-hl={tone(s, i)}>{t}</span>{i < KO.length - 1 ? ' ' : ''}</Fragment>
                      ))}
                    </span></div>
                    <div className="gp-pending" aria-hidden>
                      {[100, 100, 100, 100, 100, 64].map((w, i) => <i key={i} style={{ width: `${w}%` }} />)}
                    </div>
                  </div>
                  <div className="gp-tu-h">1 서론</div>
                  <div className="gp-pending gp-pending--live" aria-hidden>
                    {[100, 100, 100, 72].map((w, i) => <i key={i} style={{ width: `${w}%` }} />)}
                  </div>
                </article>
              </div>
            }
          >
            <Sheet>
              <div className="gp-page__title">{TITLE_EN}</div>
              <div className="gp-page__authors">
                {[88, 76, 82].map((w, i) => <span key={i}><Bar w={w} h={5} tone={2} /><Bar w={w - 20} h={4} tone={1} /></span>)}
              </div>
              <div className="gp-page__abs-label">Abstract</div>
              <p className="gp-page__abs" data-cursor="ibeam">
                {EN.map((t, i) => (
                  <Fragment key={i}><span className="gp-s" data-target={`en-${i}`} data-hl={tone(s, i)}>{t}</span>{i < EN.length - 1 ? ' ' : ''}</Fragment>
                ))}
              </p>
              <div className="gp-page__h">1&nbsp;&nbsp;&nbsp;Introduction</div>
              <div className="gp-page__lines">
                {[318, 330, 324, 330, 296, 328, 330, 312, 326].map((w, i) => <Bar key={i} w={w} h={4} tone={1} />)}
              </div>
            </Sheet>
          </Shell>
          <span data-target="rest" style={{ position: 'absolute', left: REST.x, top: REST.y }} />
        </>
      )}
    </Stage>
  )
}
