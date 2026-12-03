import { Link } from 'react-router'
import PageNotice from '../components/PageNotice.jsx'
import ReadAccuracyBar from '../components/ReadAccuracyBar.jsx'
import StatTile from '../components/StatTile.jsx'
import { formatDateTime, formatPercent } from '../helpers/format.js'
import { apiErrorText, getInsights } from '../helpers/tracker.js'
import { useLoad } from '../helpers/useLoad.js'
import './InsightsPage.css'

// Below this many scored bets, a percentage moves too much to mean anything.
const ENOUGH_BETS = 30

const bets = (count) => `${count} scored ${count === 1 ? 'bet' : 'bets'}`

function InsightsPage() {
  const { data, error, loading } = useLoad(getInsights, 'insights')

  return (
    <div className="insights-page">
      <header>
        <div className="insights-eyebrow">INSIGHTS</div>
        <h1 className="insights-title">Your stats</h1>
        <p className="insights-text">How the bluff reads have held up, and how you have been playing.</p>
      </header>

      {loading && <PageNotice kind="loading" />}
      {error && <PageNotice kind="error" title="Couldn’t load your stats" text={apiErrorText(error)} />}
      {data?.hands === 0 && (
        <PageNotice
          kind="empty"
          title="Nothing to show yet"
          text="Track a game and your stats build up here."
          action={{ to: '/sessions', label: 'Track a game' }}
        />
      )}

      {data?.hands > 0 && (
        <>
          <div className="insights-tiles">
            <StatTile label="Sessions" value={data.sessions} hint={`${data.hands} ${data.hands === 1 ? 'hand' : 'hands'}`} />
            <StatTile label="Bets read" value={data.judged_bets} hint={`${data.labeled_bets} scored from shown cards`} />
            <StatTile label="Read accuracy" value={formatPercent(data.read_accuracy)} hint="on the right side of 50%" />
            <StatTile
              label="Always guessing the same"
              value={formatPercent(data.baseline_accuracy)}
              hint="the score the reads have to beat"
            />
          </div>

          {data.labeled_bets < ENOUGH_BETS && (
            <p className="insights-warning" role="note">
              Only {bets(data.labeled_bets)} so far. Treat these percentages as noise until there are at least{' '}
              {ENOUGH_BETS}. A bet is scored once you enter the cards that player showed.
            </p>
          )}

          <section className="insights-section">
            <h2 className="insights-subtitle">Read accuracy by session</h2>
            {data.by_session.length === 0 ? (
              <p className="insights-quiet">No scored bets yet.</p>
            ) : (
              <ol className="insights-list">
                {data.by_session.map((session) => (
                  <li className="insights-row" key={session.id}>
                    <Link className="insights-link" to={`/sessions/${session.id}`}>
                      {session.label || formatDateTime(session.created_at)}
                    </Link>
                    <ReadAccuracyBar value={session.read_accuracy} label={bets(session.labeled_bets)} />
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="insights-section">
            <h2 className="insights-subtitle">Which signals pointed the right way</h2>
            {data.signals.length === 0 ? (
              <p className="insights-quiet">No scored bets yet.</p>
            ) : (
              <>
                <ul className="insights-list">
                  {data.signals.map((signal) => (
                    <li className="insights-row" key={signal.code}>
                      <span>{signal.label}</span>
                      <ReadAccuracyBar value={signal.accuracy} label={`Right ${signal.right} of ${signal.seen}`} />
                    </li>
                  ))}
                </ul>
                <p className="insights-quiet">Counts a signal only when it was one of the top three reasons for a bet.</p>
              </>
            )}
          </section>

          <section className="insights-section">
            <h2 className="insights-subtitle">Your play</h2>
            {data.own_play.hands === 0 ? (
              <p className="insights-quiet">Finish a hand you are seated in to see this.</p>
            ) : (
              <div className="insights-tiles">
                <StatTile label="Hands dealt in" value={data.own_play.hands} />
                <StatTile label="Played" value={formatPercent(data.own_play.played_rate)} hint="called or raised before the flop" />
                <StatTile label="Raised first round" value={formatPercent(data.own_play.raised_rate)} hint="before the flop" />
                <StatTile
                  label="Hands won"
                  value={formatPercent(data.own_play.won_rate)}
                  hint={`of ${data.own_play.results} with a result`}
                />
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

export default InsightsPage
