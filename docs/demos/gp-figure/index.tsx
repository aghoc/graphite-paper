import { Bar, Stage, Stream, type Act } from '../../kit'
import { Ico, ICON, Shell, Sheet, TITLE_EN } from '../gp-shared/shell'
import '../gp-shared/gp.css'

// 그림 설명: hover a figure in the PDF, press 설명, and a floating card
// explains it word by word, ready for a follow-up question.
type S = { hover: boolean; card: boolean; words: number }
const initial: S = { hover: false, card: false, words: 0 }
const A = '검색 헤드만 전체 문맥을 보게 하고 나머지를 지역 창으로 줄이면, 정확도는 거의 그대로(98%)이고 메모리는 4.1배 줄어요. 오른쪽 막대 두 개가 그 차이예요.'
const WORDS = A.split(' ').length
const POSTER: S = { hover: false, card: true, words: WORDS }
const REST = { x: 150, y: 470 }

async function script(a: Act<S>) {
  await a.wait(900)
  await a.move('fig')
  await a.set({ hover: true })
  a.mark('hover')
  await a.wait(900)
  await a.click('explain')
  a.mark('explain')
  await a.set({ card: true })
  await a.wait(450)
  for (let i = 1; i <= WORDS; i++) {
    a.put({ words: i })
    await a.wait(70)
  }
  a.mark('answer')
  await a.move('rest')
  await a.set({ hover: false })
  await a.wait(3200)
  await a.set({ card: false })
  await a.wait(600)
  await a.snap({ ...initial })
  await a.wait(300)
}

function Chart() {
  return (
    <svg viewBox="0 0 320 120" aria-hidden>
      <g fill="none" stroke="#c9ced6" strokeWidth="1"><path d="M30 14H310M30 54H310M30 94H310" /></g>
      <g fill="#8b9097"><rect x="56" y="22" width="34" height="72" rx="3" /><rect x="96" y="26" width="34" height="68" rx="3" fill="#090b0c" /></g>
      <g fill="#8b9097"><rect x="190" y="14" width="34" height="80" rx="3" /><rect x="230" y="68" width="34" height="26" rx="3" fill="#090b0c" /></g>
    </svg>
  )
}

export default function GpFigure() {
  return (
    <Stage width={880} height={500} initial={initial} poster={POSTER} script={script} accent="#090b0c" cursor={{ at: REST }} className="gp">
      {(s) => (
        <>
          <Shell>
            <Sheet className="gf-page">
              <div className="gp-page__title">{TITLE_EN}</div>
              <div className="gp-page__lines" style={{ marginTop: 14 }}>
                {[318, 330, 296, 324].map((w, i) => <Bar key={i} w={w} h={4} tone={1} />)}
              </div>
              <div className="gf-wrap">
              <div className="gf-fig" data-target="fig" data-hover={s.hover || undefined}>
                <Chart />
                <div className="gf-cap">Figure 2: Accuracy and memory, full attention vs. retrieval heads</div>
              </div>
                <div className="gf-tools" style={{ opacity: s.hover && !s.card ? 1 : 0, transition: 'opacity .2s' }}>
                  <span className="gf-tool" data-primary data-target="explain">설명 <kbd>E</kbd></span>
                  <span className="gf-tool gf-tool--icon"><Ico d={ICON.copy} size={14} /></span>
                </div>
              </div>
              <div className="gp-page__lines" style={{ marginTop: 16 }}>
                {[326, 330, 308, 330, 290].map((w, i) => <Bar key={i} w={w} h={4} tone={1} />)}
              </div>
            </Sheet>
            <div className="gf-card" style={{ opacity: s.card ? 1 : 0, transform: s.card ? 'none' : 'translateY(6px) scale(.98)', transition: 'opacity .3s, transform .3s', willChange: 'transform' }}>
              <div className="gf-card__head">
                <span className="gf-card__thumb"><Chart /></span>그림 설명
                <span className="gp-iconbtn"><Ico d={ICON.close} size={14} /></span>
              </div>
              <Stream text={A} count={s.words} />
              <div className="gf-ask">이어서 질문하기<span className="gp-iconbtn"><Ico d={ICON.send} size={14} /></span></div>
            </div>
          </Shell>
          <span data-target="rest" style={{ position: 'absolute', left: REST.x, top: REST.y }} />
        </>
      )}
    </Stage>
  )
}
