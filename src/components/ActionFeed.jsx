import BluffReadBadge from './BluffReadBadge.jsx'
import { capitalize } from '../helpers/format.js'
import { formatChips } from '../helpers/cards.js'
import { describeAction } from '../helpers/table.js'
import { verdictOf } from '../helpers/verdict.js'
import './ActionFeed.css'

// What has been logged in the current hand, newest first, with a bluff read on each bet and raise.
function ActionFeed({ actions }) {
  if (actions.length === 0) {
    return <p className="actionfeed-empty">Nothing logged in this hand yet.</p>
  }
  return (
    <ol className="actionfeed">
      {[...actions].reverse().map((action) => {
        const verdict = verdictOf(action)
        return (
          <li className="actionfeed-item" key={action.id}>
            <div className="actionfeed-main">
              <span className="actionfeed-text">
                <strong>{action.opponent_name}</strong> {describeAction(action, formatChips)}
                <span className="actionfeed-street"> · {capitalize(action.street)}</span>
                {action.has_face && <span className="actionfeed-face"> · face read</span>}
              </span>
              {verdict && (
                <span className={`actionfeed-verdict ${verdict.hit ? 'actionfeed-hit' : 'actionfeed-miss'}`}>{verdict.text}</span>
              )}
              {action.probability !== null && action.was_bluff === null && (
                <span className="actionfeed-pending">Scored when their cards are shown</span>
              )}
            </div>
            {action.probability !== null && (
              <BluffReadBadge read={{ probability: action.probability, reasons: action.reasons, calibrated: false }} />
            )}
          </li>
        )
      })}
    </ol>
  )
}

export default ActionFeed
