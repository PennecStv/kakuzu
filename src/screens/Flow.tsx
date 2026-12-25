import { Plus } from 'lucide-react';
import { useMemo } from 'react';
import type { CategoryPick } from '../components/CategoryEntries';
import { FlowChart } from '../components/FlowChart';
import { PeriodSwitcher } from '../components/PeriodSwitcher';
import { Segmented } from '../components/Segmented';
import { TransactionRow } from '../components/TransactionRow';
import { type Period, periodLabel } from '../lib/dates';
import { formatMoney, formatSigned } from '../lib/money';
import { plannedEntries, sortRecurring } from '../lib/recurring';
import { type Slice, byCategory, foldSlices, inPeriod, totals } from '../lib/stats';
import { categoryColor, useStore } from '../store/store';
import type { Kind, Recurring } from '../store/types';

interface Props {
  period: Period;
  onPeriod: (p: Period) => void;
  kind: Kind;
  onKind: (kind: Kind) => void;
  onRecurring: (recurring?: Recurring) => void;
  onCategory: (pick: CategoryPick) => void;
}

/** Cash-flow, a page of its own over the tabs: where the money goes, and what comes back every month. */
export function Flow({ period, onPeriod, kind, onKind, onRecurring, onCategory }: Props) {
  const transactions = useStore((s) => s.transactions);
  const recurring = useStore((s) => s.recurring);
  const categories = useStore((s) => s.categories);
  const currency = useStore((s) => s.settings.currency);
  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const fixed = totals(recurring);
  // A month to come shows the recurring entries it will get, not only what is already in it.
  const planned = plannedEntries(recurring, period);
  const upcoming = planned.filter((e) => e.kind === kind).length;
  const scoped = [...inPeriod(transactions, period), ...planned];
  const slices = foldSlices(byCategory(scoped, kind));
  const sum = totals(scoped);
  const money = (minor: number) => formatMoney(minor, currency);
  const labelOf = (s: Slice) => (s.id ? (byId.get(s.id)?.name ?? 'Sans catégorie') : 'Autres');

  return (
    <>
      <PeriodSwitcher period={period} onChange={onPeriod} />
      <button type="button" className="button button--primary button--wide" onClick={() => onRecurring()}>
        <Plus aria-hidden="true" />
        Nouvelle opération récurrente
      </button>
      <section className="card" aria-labelledby="flow-title">
        <h2 id="flow-title" className="card__title">
          {kind === 'expense' ? 'Où va l’argent' : 'D’où vient l’argent'}
        </h2>
        <Segmented
          label="Flux"
          value={kind}
          onChange={onKind}
          options={[
            { value: 'expense', label: 'Dépenses' },
            { value: 'income', label: 'Revenus' },
          ]}
        />
        {slices.length === 0 ? (
          <p className="empty">{kind === 'expense' ? 'Aucune dépense sur cette période.' : 'Aucun revenu sur cette période.'}</p>
        ) : (
          // A new key replays the ribbons drawing in when the kind or the period changes.
          <FlowChart
            key={`${kind}-${period}`}
            kind={kind}
            slices={slices}
            total={money(kind === 'expense' ? sum.expense : sum.income)}
            caption={`${periodLabel(period)} · ${slices.length > 1 ? `${slices.length} catégories` : '1 catégorie'}`}
            categoryOf={(s) => (s.id ? byId.get(s.id) : undefined)}
            colorOf={(s) => categoryColor(s.id ? byId.get(s.id) : undefined)}
            labelOf={labelOf}
            money={money}
            onOpen={(s) => onCategory({ title: labelOf(s), kind, ids: s.id ? [s.id] : (s.folded ?? []), planned: true })}
          />
        )}
        {upcoming > 0 && (
          <p className="hint flow__planned">
            {upcoming > 1 ? `Dont ${upcoming} opérations récurrentes à venir.` : 'Dont 1 opération récurrente à venir.'}
          </p>
        )}
      </section>
      <section className="card" aria-labelledby="recurring-title">
        <h2 id="recurring-title" className="card__title">
          Chaque mois
        </h2>
        {recurring.length > 0 ? (
          <>
            <ul className="tx-list">
              {sortRecurring(recurring).map((r) => (
                <TransactionRow key={r.id} transaction={r} category={byId.get(r.categoryId)} currency={currency} onOpen={onRecurring} />
              ))}
            </ul>
            <dl className="balance__split recurring__sum">
              <div>
                <dt>Revenus</dt>
                <dd className={fixed.income ? 'is-income' : ''}>{formatSigned(fixed.income, currency)}</dd>
              </div>
              <div>
                <dt>Dépenses</dt>
                <dd>{formatSigned(-fixed.expense, currency)}</dd>
              </div>
              <div className="balance__full">
                <dt>Reste chaque mois</dt>
                <dd className={fixed.balance > 0 ? 'is-income' : fixed.balance < 0 ? 'is-negative' : ''}>
                  {formatSigned(fixed.balance, currency)}
                </dd>
              </div>
            </dl>
          </>
        ) : (
          <p className="hint">Un salaire, un loyer, un abonnement : ajoutés le 1er de chaque mois, puis modifiables comme les autres opérations.</p>
        )}
      </section>
    </>
  );
}
