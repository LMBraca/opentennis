/**
 * DES-4: the match node. The design system's signature component.
 *
 * Appears in brackets, schedules, result lists, and the review queue, so it
 * has to work at 240px in a bracket column and full-width on a phone.
 *
 * ┌─────────────────────────────────────┐
 * │▌¹ Alvarez / Chen           6  7  –  │  winner: ink-900, clay left rule
 * │  ⁴ Okonkwo / Reid          4  6  –  │  loser:  ink-500
 * └─────────────────────────────────────┘
 *
 * Three things it must get right (docs/design-system.md §4):
 *
 *   - Score columns are FIXED WIDTH so every node in a bracket aligns
 *     vertically. Columns, not inline text.
 *   - Seeds are OFTEN ABSENT, because most draws are unseeded. The node must
 *     look deliberate with no superscript rather than like something failed to
 *     load, so no space is reserved for a missing seed.
 *   - Names are NEVER truncated mid-surname. They shrink to 13px and then
 *     wrap to two lines. "Vandenberg…" is worse than a taller node.
 */

import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import styles from './match-node.module.css';

/**
 * The words this node needs that are not data.
 *
 * Passed in rather than imported, because the node is rendered from server
 * components that already know the locale and from the style guide, which
 * has no locale at all. Defaults are English so a caller that genuinely has
 * no dictionary still renders a sentence.
 */
export interface MatchNodeLabels {
  readonly undecided: string;
  readonly versus: string;
  readonly defeated: string;
  readonly beat: (outcome: string) => string;
  readonly live: string;
  readonly seed: (n: number) => string;
  readonly receivesBye: (name: string) => string;
  readonly entrant: string;
}

const DEFAULT_LABELS: MatchNodeLabels = {
  undecided: 'To be decided',
  versus: 'versus',
  defeated: 'defeated',
  beat: (outcome) => `beat (${outcome})`,
  live: 'Live',
  seed: (n) => `seed ${n}`,
  receivesBye: (name) => `${name} receives a bye`,
  entrant: 'Entrant',
};

export type SideState = 'winner' | 'loser' | 'undecided' | 'live' | 'waiting';

export interface MatchNodeSide {
  /** Display name. "Alvarez" or "Alvarez / Chen" for doubles. */
  readonly name: string | null;
  /** Rendered as a superscript. Null for the common unseeded case. */
  readonly seed?: number | null | undefined;
  /** Games per set. A dash renders for sets not played. */
  readonly scores?: readonly (number | null)[] | undefined;
  /** Tiebreak points, shown as a smaller superscript on the set score. */
  readonly tiebreaks?: readonly (number | null)[] | undefined;
  /**
   * What this side is waiting on, when undecided: "Winner of QF2",
   * "Grupo 2, 1.º". Already rendered in the reader's language by the
   * caller. Never leave an empty box — an unexplained blank is the most
   * common cause of organizer distrust.
   */
  readonly sourceLabel?: string | null | undefined;
  readonly isWinner?: boolean | undefined;
}

export interface MatchNodeProps extends Pick<
  React.HTMLAttributes<HTMLElement>,
  'tabIndex' | 'role'
> {
  /** Data attributes the bracket uses to address this node by keyboard. */
  readonly ['data-match-id']?: string;
  readonly ['data-round']?: number;
  readonly ['data-slot']?: number;
  readonly sides: readonly [MatchNodeSide, MatchNodeSide];
  readonly status?: 'pending' | 'bye' | 'live' | 'complete' | undefined;
  /** RET, W/O, DEF — rendered as a label-styled suffix. */
  readonly outcomeLabel?: string | null | undefined;
  /** Number of score columns to reserve. Keeps a bracket's columns aligned. */
  readonly setColumns?: number;
  /** Words for the screen-reader sentence. English when omitted. */
  readonly labels?: MatchNodeLabels | undefined;
  readonly courtLabel?: string | null;
  readonly timeLabel?: string | null;
  readonly onSelect?: () => void;
  /**
   * The match's own page. Makes the whole node one link, so the accessible
   * name below is also what the link announces. Leave it out for a bye:
   * nobody played one, so there is nothing to open.
   */
  readonly href?: string | undefined;
  readonly style?: CSSProperties;
  readonly className?: string;
}

function SeedMark({ seed }: { readonly seed: number | null | undefined }): ReactNode {
  // No placeholder when unseeded: most draws have no seeds at all, and
  // reserving space for a missing one makes the node look broken.
  if (seed === null || seed === undefined) return null;
  return <sup className={styles.seed}>{seed}</sup>;
}

function ScoreCells({
  side,
  columns,
}: {
  readonly side: MatchNodeSide;
  readonly columns: number;
}): ReactNode {
  const scores = side.scores ?? [];
  return (
    <>
      {Array.from({ length: columns }, (_, i) => {
        const value = scores[i];
        const tiebreak = side.tiebreaks?.[i];
        return (
          <span key={i} className={styles.scoreCell} aria-hidden={value == null}>
            {value == null ? (
              <span className={styles.scoreEmpty}>–</span>
            ) : (
              <>
                {value}
                {tiebreak != null && <sup className={styles.tiebreak}>{tiebreak}</sup>}
              </>
            )}
          </span>
        );
      })}
    </>
  );
}

function Side({
  side,
  columns,
  status,
  outcomeLabel,
  labels,
}: {
  readonly side: MatchNodeSide;
  readonly columns: number;
  readonly status: NonNullable<MatchNodeProps['status']>;
  readonly outcomeLabel: string | null | undefined;
  readonly labels: MatchNodeLabels;
}): ReactNode {
  const undecided = side.name === null;
  const state: SideState =
    status === 'live'
      ? 'live'
      : undecided
        ? 'undecided'
        : side.isWinner === true
          ? 'winner'
          : /* Only a finished match has a loser. Two players waiting to go on
               were both greyed out, as though each had already lost. */
            status === 'pending'
            ? 'waiting'
            : 'loser';

  return (
    <div className={styles.side} data-state={state}>
      <span className={styles.rule} aria-hidden="true" />
      <span className={styles.name}>
        {undecided ? (
          <span className={styles.source}>{side.sourceLabel ?? labels.undecided}</span>
        ) : (
          <>
            <SeedMark seed={side.seed} />
            {side.name}
            {outcomeLabel != null && side.isWinner !== true && (
              <span className={styles.outcome}>{outcomeLabel}</span>
            )}
          </>
        )}
      </span>
      <span className={styles.scores}>
        <ScoreCells side={side} columns={columns} />
      </span>
    </div>
  );
}

/**
 * Screen-reader sentence for the whole match, so a bracket is navigable
 * without sight: "Alvarez and Chen, seed 1, defeated Okonkwo and Reid, seed 4,
 * 6-4, 7-6." Assembled here rather than left to the DOM order, which would
 * read as a meaningless run of numbers.
 */
function describeMatch(
  sides: readonly [MatchNodeSide, MatchNodeSide],
  status: NonNullable<MatchNodeProps['status']>,
  labels: MatchNodeLabels,
  outcomeLabel?: string | null,
): string {
  const describeSide = (s: MatchNodeSide): string => {
    if (s.name === null) return s.sourceLabel ?? labels.undecided;
    return s.seed == null ? s.name : `${s.name}, ${labels.seed(s.seed)}`;
  };

  if (status === 'bye') {
    const present = sides.find((s) => s.name !== null);
    return labels.receivesBye(present?.name ?? labels.entrant);
  }

  const [a, b] = sides;
  if (a.name === null || b.name === null) {
    return `${describeSide(a)} ${labels.versus} ${describeSide(b)}`;
  }

  /** From the point of view of whoever the sentence names first. */
  const scoreLine = (first: MatchNodeSide, second: MatchNodeSide): string => {
    const sets = (first.scores ?? []).flatMap((value, i) => {
      const other = second.scores?.[i];
      return value == null || other == null ? [] : [`${value}-${other}`];
    });
    return sets.length === 0 ? '' : `, ${sets.join(', ')}`;
  };

  const winner = sides.find((s) => s.isWinner === true);
  if (winner === undefined || status === 'live') {
    const prefix = status === 'live' ? `${labels.live}: ` : '';
    return `${prefix}${describeSide(a)} ${labels.versus} ${describeSide(b)}${scoreLine(a, b)}`;
  }

  const loser = sides.find((s) => s !== winner) as MatchNodeSide;
  const verb = outcomeLabel == null ? labels.defeated : labels.beat(outcomeLabel);
  return `${describeSide(winner)} ${verb} ${describeSide(loser)}${scoreLine(winner, loser)}`;
}

export function MatchNode({
  sides,
  status = 'pending',
  outcomeLabel,
  setColumns = 3,
  labels = DEFAULT_LABELS,
  courtLabel,
  timeLabel,
  onSelect,
  href,
  style,
  className,
  ...rest
}: MatchNodeProps): ReactNode {
  const root = {
    className: [styles.node, className].filter(Boolean).join(' '),
    'data-status': status,
    style,
    'aria-label': describeMatch(sides, status, labels, outcomeLabel),
    /*
     * Pass-through so the bracket can make THIS element the keyboard
     * focus target. Focus has to land on the element that carries the
     * accessible name; a bare tabbable <div> wrapped around it has no
     * name of its own and screen readers announce it inconsistently.
     */
    ...rest,
  };

  const content = (
    <>
      {/* The visible rows are decorative: the aria-label above carries the
          whole match as one readable sentence. */}
      <div aria-hidden="true" className={styles.rows}>
        <Side
          side={sides[0]}
          columns={setColumns}
          status={status}
          outcomeLabel={outcomeLabel}
          labels={labels}
        />
        <Side
          side={sides[1]}
          columns={setColumns}
          status={status}
          outcomeLabel={outcomeLabel}
          labels={labels}
        />
      </div>
      {(courtLabel != null || timeLabel != null) && (
        <div aria-hidden="true" className={styles.meta}>
          {courtLabel != null && <span>{courtLabel}</span>}
          {timeLabel != null && <span>{timeLabel}</span>}
        </div>
      )}
    </>
  );

  if (href !== undefined) {
    return (
      /* No prefetch: a 64-draw puts 63 of these on one page, and warming
         every match to open one of them is 62 wasted queries. */
      <Link href={href} prefetch={false} {...root}>
        {content}
      </Link>
    );
  }
  if (onSelect !== undefined) {
    return (
      <button type="button" onClick={onSelect} {...root}>
        {content}
      </button>
    );
  }
  return <div {...root}>{content}</div>;
}
