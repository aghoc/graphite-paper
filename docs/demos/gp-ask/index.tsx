import { Fragment } from 'react'
import { Bar, Stage, Stream, type Act } from '../../kit'
import { Ico, ICON, Shell, Sheet, TITLE_EN } from '../gp-shared/shell'
import '../gp-shared/gp.css'

// 구절 선택 & 질문: drag over a phrase, pick 쉬운 설명 in the bubble, and the
// side view moves to the 질문 tab with the answer streaming in.
type S = { sel: number; bubble: boolean; tab: number; words: number; fade: boolean }
const P = 'Long-context language models spend most of their attention on tokens that never change the answer. We find that a handful of retrieval heads decide which earlier passages the model actually reads. Restricting every other head to a local window keeps 98% of long-document QA accuracy.'
const PHRASE = 'a handful of retrieval heads'
const START = P.indexOf(PHRASE)
const END = START + PHRASE.length
const A = '논문은 모든 헤드가 아니라 아주 적은 수의 헤드만 “어디를 읽을지”를 정한다고 말해요. 나머지 헤드는 가까운 글자만 봐도 충분하다는 뜻이에요.'
const WORDS = A.split(' ').length
const initial: S = { sel: START, bubble: false, tab: 0, words: 0, fade: false }
const POSTER: S = { sel: END, bubble: false, tab: 1, words: WORDS, fade: false }
const REST = { x: 150, y: 470 }

async function script(a: Act<S>) {
  await a.wait(900)
  const r = a.rect('phrase')
  const s0 = r
  const e0 = { x: r.x + r.width, y: r.y, height: r.height }
  await a.move({ x: s0.x + 1, y: s0.y + s0.height / 2 })
  await a.wait(200)
  a.mark('select')
  await a.drag({ x: e0.x + 1, y: e0.y + e0.height / 2 }, (at) => a.put({ sel: Math.max(START, a.caret('para', at)) }), { duration: 1100 })
  a.put({ sel: END })
  await a.wait(150)
  await a.set({ bubble: true })
  await a.wait(500)
  await a.click({ at: 'easy', x: 0.85, y: 0.9 })
  a.mark('ask')
  await a.set({ bubble: false, tab: 1 })
  await a.wait(700)
  for (let i = 1; i <= WORDS; i++) {
    a.put({ words: i })
    await a.wait(70)
  }
  a.mark('answer')
  await a.move('rest')
  await a.wait(3200)
  await a.set({ fade: true })
  await a.wait(350)
  await a.snap({ ...initial, fade: true })
  await a.set({ fade: false })
  await a.wait(500)
}

export default function GpAsk() {
  return (
    <Stage width={880} height={500} initial={initial} poster={POSTER} script={script} accent="#090b0c" cursor={{ at: REST }} className="gp">
      {(s) => (
        <>
          <Shell
            tab={s.tab}
            side={
              <>
                <div className="gp-pane" style={{ opacity: s.tab === 0 && !s.fade ? 1 : 0, transition: 'opacity .3s', position: 'absolute', top: 52, left: 0, right: 0, bottom: 0 }}>
                  <div className="gp-trlist" style={{ paddingTop: 14 }}>
                    <div className="gp-tu-label">초록</div>
                    <div className="gp-pending" aria-hidden>{[100, 100, 100, 100, 100, 64].map((w, i) => <i key={i} style={{ width: `${w}%` }} />)}</div>
                  </div>
                </div>
                <div className="gp-pane" style={{ opacity: s.tab === 1 && !s.fade ? 1 : 0, transition: 'opacity .3s', position: 'absolute', top: 52, left: 0, right: 0, bottom: 0 }}>
                  <div className="ga-pills">
                    <span className="ga-pill">📝 이 논문 요약</span>
                    <span className="ga-pill">💡 쉬운 설명</span>
                  </div>
                  <div className="ga-log">
                    <div className="ga-quote"><b>쉬운 설명</b>{PHRASE}</div>
                    <div className="ga-answer"><Stream text={A} count={s.words} /></div>
                  </div>
                  <div className="gf-ask ga-form">이 논문에 대해 질문<span className="gp-iconbtn"><Ico d={ICON.send} size={14} /></span></div>
                </div>
              </>
            }
          >
            <Sheet>
              <div className="gp-page__title">{TITLE_EN}</div>
              <div className="gp-page__authors">
                {[88, 76, 82].map((w, i) => <span key={i}><Bar w={w} h={5} tone={2} /><Bar w={w - 20} h={4} tone={1} /></span>)}
              </div>
              <div className="gp-page__abs-label">Abstract</div>
              <p className="gp-page__abs" data-cursor="ibeam" data-target="para" style={{ position: 'relative', hyphens: 'none' }}>
                {P.slice(0, START)}
                <span data-target="phrase" style={{ whiteSpace: 'nowrap' }}><span className="ga-sel">{P.slice(START, Math.max(START, s.sel))}</span>{P.slice(Math.max(START, s.sel), END)}</span>
                {P.slice(END)}
              </p>
              <div className="gp-page__h">1&nbsp;&nbsp;&nbsp;Introduction</div>
              <div className="gp-page__lines">
                {[318, 330, 324, 330, 296, 328].map((w, i) => <Bar key={i} w={w} h={4} tone={1} />)}
              </div>
            </Sheet>
            <div className="ga-bubble" data-target="bubble" style={{ left: 120, top: 136, opacity: s.bubble ? 1 : 0, transition: 'opacity .2s' }}>
              <span>번역</span><span data-target="easy">쉬운 설명</span><span>질문</span>
            </div>
          </Shell>
          <span data-target="rest" style={{ position: 'absolute', left: REST.x, top: REST.y }} />
        </>
      )}
    </Stage>
  )
}
