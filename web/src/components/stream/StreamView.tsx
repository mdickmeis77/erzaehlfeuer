import { describeRoll } from "@/lib/dice";
import type { StreamData, StreamPost } from "@/lib/stream";
import { ROLL_FLASH_MS, rollHighlight } from "@/lib/streamRules";

export type StreamLayout = "overlay" | "seite";

const speakerName = (p: StreamPost) => p.speaker ?? (p.asGm ? "Spielleitung" : (p.characterName ?? p.authorName));

function RollChip({ post }: { post: StreamPost }) {
  if (!post.roll) return null;
  const hl = rollHighlight(post.roll);
  return (
    <div className={`st-roll ${hl ? `st-roll-${hl}` : ""}`}>
      {post.rollLabel && <span className="st-roll-label">{post.rollLabel}</span>}
      <strong>{post.roll.total}</strong>
      <span className="st-roll-detail">{describeRoll(post.roll)}</span>
    </div>
  );
}

function Posts({ posts }: { posts: StreamPost[] }) {
  if (posts.length === 0) return <p className="st-muted">Noch ist es still am Feuer …</p>;
  return (
    <ol className="st-posts">
      {posts.map((p) => (
        <li key={p.id} className={`st-post ${p.asGm ? "st-post-gm" : ""}`}>
          <p className="st-speaker">{speakerName(p)}</p>
          {p.body && <p className="st-body">{p.body}</p>}
          <RollChip post={p} />
        </li>
      ))}
    </ol>
  );
}

function Party({ party }: { party: StreamData["party"] }) {
  if (party.length === 0) return null;
  return (
    <ul className="st-party">
      {party.map((c) => {
        const pct = c.hpMax > 0 ? Math.max(0, Math.min(100, Math.round((c.hpCurrent / c.hpMax) * 100))) : 0;
        const down = c.hpCurrent <= 0;
        return (
          <li key={c.id} className={`st-member ${down ? "st-member-down" : ""}`}>
            <div className="st-member-head">
              <span className="st-member-name">{c.name}</span>
              <span className="st-member-hp">
                {c.hpCurrent}/{c.hpMax}
                {c.hpTemp > 0 && <span className="st-temp"> +{c.hpTemp}</span>}
              </span>
            </div>
            <div className="st-bar" aria-hidden>
              <div style={{ width: `${pct}%` }} className={pct <= 25 ? "st-bar-low" : ""} />
            </div>
            <p className="st-member-sub">{down ? "Bewusstlos" : c.summary}</p>
          </li>
        );
      })}
    </ul>
  );
}

// Große Einblendung des neuesten Wurfs. Bleibt beim Neuladen dieselbe (key), damit die Animation nur einmal läuft.
function DiceFlash({ post, now }: { post: StreamData["lastRoll"]; now: number }) {
  if (!post?.roll || now - post.createdAt.getTime() > ROLL_FLASH_MS) return null;
  const hl = rollHighlight(post.roll);
  return (
    <div key={post.id} className={`st-flash ${hl ? `st-flash-${hl}` : ""}`} role="status">
      <p className="st-flash-who">{speakerName(post)}</p>
      {post.rollLabel && <p className="st-flash-label">{post.rollLabel}</p>}
      <p className="st-flash-total">{post.roll.total}</p>
      {hl && <p className="st-flash-hl">{hl === "crit" ? "Natürliche 20!" : "Natürliche 1 …"}</p>}
    </div>
  );
}

export function StreamView({ data, layout, now }: { data: StreamData; layout: StreamLayout; now: number }) {
  const { campaign, scene, posts, party, lastRoll } = data;

  if (layout === "overlay") {
    return (
      <div className="st-overlay">
        <header className="st-panel st-ov-title">
          <p className="st-eyebrow">Erzählfeuer · {campaign.name}</p>
          <h1 className="st-title">{scene?.title ?? "Gleich geht es los"}</h1>
        </header>
        <section className="st-ov-posts">
          <Posts posts={posts.slice(-3)} />
        </section>
        <aside className="st-ov-side">
          <div className="st-panel">
            <Party party={party} />
          </div>
          {campaign.recap && (
            <div className="st-panel st-recap st-recap-clamp">
              <p className="st-eyebrow">Was bisher geschah</p>
              <p>{campaign.recap}</p>
            </div>
          )}
        </aside>
        <DiceFlash post={lastRoll} now={now} />
      </div>
    );
  }

  return (
    <div className="st-page">
      <header className="st-page-head">
        <p className="st-eyebrow">Erzählfeuer · {campaign.name}</p>
        <h1 className="st-title">{scene?.title ?? "Gleich geht es los"}</h1>
        {scene?.description && <p className="st-scene-desc">{scene.description}</p>}
      </header>
      <div className="st-page-grid">
        <section>
          {campaign.recap && (
            <div className="st-panel st-recap mb-6">
              <p className="st-eyebrow">Was bisher geschah</p>
              <p>{campaign.recap}</p>
            </div>
          )}
          <Posts posts={posts} />
        </section>
        <aside>
          <p className="st-eyebrow mb-3">Die Gruppe</p>
          <Party party={party} />
        </aside>
      </div>
      <DiceFlash post={lastRoll} now={now} />
    </div>
  );
}
