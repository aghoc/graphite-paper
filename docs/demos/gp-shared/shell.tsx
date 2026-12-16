import { type ReactNode } from 'react'
import { Segmented, Window } from '../../kit'
import logo from './logo.png'
import './gp.css'

// The Graphite Paper window as it looks after the console-style redesign:
// a 64px icon rail on the grey canvas, a 56px top bar, the paper on the
// canvas and a white side view. Tokens come from the app's own src/theme.css.

export const TITLE_EN = 'Sparse Retrieval Heads for Long-Context Language Models'
export const TITLE_KO = '장문 언어 모델을 위한 희소 검색 헤드'

export const ICON = {
  book: <><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" /><path d="M5 17a3 3 0 0 1 3-3h11" /></>,
  ai: <path d="M12 3.5 13.9 9 19.5 11 13.9 13 12 18.5 10.1 13 4.5 11 10.1 9z" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  notes: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 15v-3M12 15V8M16 15v-5" /></>,
  sidebar: <><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16" /></>,
  figure: <><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="8.5" cy="9.5" r="1.5" /><path d="m21 15-4.5-4.5a1.5 1.5 0 0 0-2.1 0L7 18" /></>,
  roadmap: <><circle cx="6" cy="19" r="2" /><circle cx="18" cy="5" r="2" /><path d="M8 19h8.5a3.5 3.5 0 0 0 0-7h-9a3.5 3.5 0 0 1 0-7H16" /></>,
  side: <><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M15 4v16" /></>,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  copy: <><rect x="8" y="8" width="12" height="12" rx="3" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
  send: <path d="M12 19V5M5 12l7-7 7 7" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  gear: <circle cx="12" cy="12" r="3" />,
}

export function Ico({ d, size = 16 }: { d: ReactNode; size?: number }) {
  return (
    <svg className="gp-ico" width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {d}
    </svg>
  )
}

export type Rail = 'doc' | 'ai' | 'search' | 'notes'

export function Shell({ rail = 'doc', doc = true, side, tab = 0, children }: { rail?: Rail; doc?: boolean; side?: ReactNode; tab?: number; children: ReactNode }) {
  const items: [Rail, ReactNode][] = [['doc', ICON.book], ['ai', ICON.ai], ['search', ICON.search], ['notes', ICON.notes]]
  return (
    <Window className="gp-window">
      <div className="gp-app">
        <nav className="gp-rail">
          <img className="gp-rail__logo" src={logo} alt="" width={30} height={30} />
          <div className="gp-rail__nav">
            {items.map(([k, d]) => (
              <span key={k} className="gp-rail__btn" data-on={rail === k || undefined}><Ico d={d} size={20} /></span>
            ))}
          </div>
          <span className="gp-rail__btn gp-rail__end"><Ico d={ICON.gear} size={20} /></span>
        </nav>
        <div className="gp-col">
          <div className="gp-top">
            <span className="gp-iconbtn"><Ico d={ICON.sidebar} /></span>
            {doc && (
              <>
                <span className="gp-sep">/</span>
                <span className="gp-docname">{TITLE_EN}</span>
              </>
            )}
            <div className="gp-top__right">
              {doc && (
                <>
                  <span className="gp-iconbtn"><Ico d={ICON.figure} /></span>
                  <span className="gp-iconbtn"><Ico d={ICON.roadmap} /></span>
                  <span className="gp-iconbtn" data-on={side ? true : undefined}><Ico d={ICON.side} /></span>
                </>
              )}
            </div>
          </div>
          <div className="gp-body">
            <section className="gp-canvas">{children}</section>
            {side && (
              <aside className="gp-side">
                <div className="gp-side__head">
                  <Segmented className="gp-seg" items={['번역', '질문']} value={tab} />
                </div>
                {side}
              </aside>
            )}
          </div>
        </div>
      </div>
    </Window>
  )
}

/** One page of the (made-up) paper, the way pdf.js draws it: white sheet on the canvas */
export function Sheet({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={`gp-page${className ? ` ${className}` : ''}`}>{children}</div>
}
