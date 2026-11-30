import { type CSSProperties, useMemo } from 'react';
import { type Period, dayLabel, periodLabel } from '../lib/dates';
import { formatSigned } from '../lib/money';
import { plannedEntries } from '../lib/recurring';
import { groupByDay, inPeriod } from '../lib/stats';
import { categoryColor, useStore } from '../store/store';
import type { Kind, Recurring, Transaction } from '../store/types';
import { CategoryIcon } from './CategoryIcon';
import { TransactionRow } from './TransactionRow';

/** A category row tapped in the split list or the flow: "Autres" stands for every category folded into it. */
export interface CategoryPick {
  title: string;
  kind: Kind;
  ids: string[];
  /** The flow counts the recurring entries a period to come will get: the list shows them too. */
  planned?: boolean;
}

interface Props extends CategoryPick {
  period: Period;
  onOpen: (t: Transaction) => void;
  onRecurring: (r: Recurring) => void;
}

/** The entries behind a category, newest day first. Read from the store, so an edit made over the sheet shows at once. */
export function CategoryEntries({ kind, ids, planned, period, onOpen, onRecurring }: Props) {
  const transactions = useStore((s) => s.transactions);
  const recurring = useStore((s) => s.recurring);
  const categories = useStore((s) => s.categories);
  const currency = useStore((s) => s.settings.currency);
  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const mine = (t: Pick<Transaction, 'kind' | 'categoryId'>) => t.kind === kind && ids.includes(t.categoryId);
  const upcoming = planned
    ? plannedEntries(recurring, period)
        .filter(mine)
        .map((e) => ({ ...e, id: `${e.recurringId}-${e.date}`, createdAt: 0 }))
    : [];
  const entries = [...inPeriod(transactions, period).filter(mine), ...upcoming];
  const total = entries.reduce((sum, t) => sum + t.amount, 0);
  // "Autres" spans several categories: no single icon or color for it.
  const category = ids.length === 1 ? byId.get(ids[0] ?? '') : undefined;

  if (entries.length === 0) return <p className="empty">Aucune opération sur cette période.</p>;

  const open = (t: Transaction) => {
    // An entry still to come is not stored yet: its recurring entry is what can be changed.
    const source = upcoming.includes(t) && recurring.find((r) => r.id === t.recurringId);
    if (source) onRecurring(source);
    else onOpen(t);
  };

  return (
    <>
      <div className="entries__sum" style={{ '--tile': categoryColor(category) } as CSSProperties}>
        <CategoryIcon category={category} />
        <div>
          <p className={`entries__total${kind === 'income' ? ' is-income' : ''}`}>
            {formatSigned(kind === 'income' ? total : -total, currency)}
          </p>
          <p className="entries__caption">
            {periodLabel(period)} · {entries.length > 1 ? `${entries.length} opérations` : '1 opération'}
            {upcoming.length > 0 && `, dont ${upcoming.length} à venir`}
          </p>
        </div>
      </div>
      {groupByDay(entries).map((g) => (
        <section key={g.day} className="day" aria-label={dayLabel(g.day)}>
          <div className="day__head">
            <h3>{dayLabel(g.day)}</h3>
            <span className={g.balance > 0 ? 'is-income' : ''}>{formatSigned(g.balance, currency)}</span>
          </div>
          <ul className="tx-list tx-list--bare">
            {g.transactions.map((t) => (
              <TransactionRow key={t.id} transaction={t} category={byId.get(t.categoryId)} currency={currency} onOpen={open} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
