import { ChevronLeft } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { THEMES } from './ascii/themes';
import { AsciiBackground } from './components/AsciiBackground';
import { BottomNav, type Tab } from './components/BottomNav';
import { CategoryEntries, type CategoryPick } from './components/CategoryEntries';
import { CategoryForm } from './components/CategoryForm';
import { Explosion } from './components/Explosion';
import { GoalForm } from './components/GoalForm';
import { RecurringForm } from './components/RecurringForm';
import { Sheet } from './components/Sheet';
import { Toast, type ToastMessage } from './components/Toast';
import { TransactionForm } from './components/TransactionForm';
import { Wordmark } from './components/Wordmark';
import { goalReminders } from './lib/goals';
import { canNotify, scheduleReminders } from './native/notifications';
import { monthOf, today, unitOf } from './lib/dates';
import { formatMoney } from './lib/money';
import { pickQuip } from './lib/quips';
import { Categories } from './screens/Categories';
import { Flow } from './screens/Flow';
import { History } from './screens/History';
import { Home } from './screens/Home';
import { Settings } from './screens/Settings';
import { onSaveError } from './store/storage';
import { useStore } from './store/store';
import type { Category, Goal, Kind, Recurring, Transaction } from './store/types';

/** The tabs, and cash-flow: a page opened from Suivi, without the bar. */
type Page = Tab | 'flow';

const TITLES: Record<Exclude<Page, 'home'>, string> = {
  history: 'Suivi',
  flow: 'Cash-flow',
  categories: 'Catégories',
  settings: 'Réglages',
};

/** The tabs as the bar lays them out, cash-flow after the one it opens from: a page slides in from its side. */
const PAGE_ORDER: Page[] = ['home', 'history', 'flow', 'categories', 'settings'];

/** The page sliding out, pinned where it was on screen while the next one slides in. */
interface Leaving {
  tab: Page;
  back: boolean;
  top: number;
  left: number;
  width: number;
}

/** Closes the sheet on top, the one holding the focus. False when none is open. */
function closeTopSheet(): boolean {
  const top = document.activeElement?.closest<HTMLDialogElement>('dialog[open]') ?? document.querySelector<HTMLDialogElement>('dialog[open]');
  top?.close();
  return Boolean(top);
}

export function App() {
  const theme = useStore((s) => s.settings.theme);
  const motion = useStore((s) => s.settings.motion);
  const currency = useStore((s) => s.settings.currency);
  const deleteTransaction = useStore((s) => s.deleteTransaction);
  const restoreTransaction = useStore((s) => s.restoreTransaction);
  const postRecurring = useStore((s) => s.postRecurring);
  const goals = useStore((s) => s.goals);
  const reminders = useStore((s) => s.settings.reminders);

  useEffect(() => {
    if (!canNotify) return;
    const planned = reminders.notify ? goalReminders(goals, new Date(), reminders, currency) : [];
    // A failed schedule keeps the previous one, and there is nothing the user could do about it.
    scheduleReminders(planned).catch(() => undefined);
  }, [goals, reminders, currency]);

  // The history entry of cash-flow outlives a reload.
  const [tab, setTab] = useState<Page>(() => (history.state === 'flow' ? 'flow' : 'home'));
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  const pages = useRef<HTMLElement>(null);
  const [period, setPeriod] = useState(() => monthOf(today()));
  // Shared by the split of the home and cash-flow, so a new entry can bring up the side it is on.
  const [kind, setKind] = useState<Kind>('expense');
  const [txSheet, setTxSheet] = useState<{ editing?: Transaction; kind?: Kind } | null>(null);
  const [catSheet, setCatSheet] = useState<{ kind: Kind; editing?: Category } | null>(null);
  const [goalSheet, setGoalSheet] = useState<{ editing?: Goal } | null>(null);
  const [recurringSheet, setRecurringSheet] = useState<{ editing?: Recurring } | null>(null);
  const [entriesSheet, setEntriesSheet] = useState<CategoryPick | null>(null);
  const [blast, setBlast] = useState<{ key: number; goalId: string } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const lastQuip = useRef<string>(undefined);

  const notify = useCallback((text: string, action?: ToastMessage['action']) => setToast({ id: Date.now(), text, action }), []);
  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    document.documentElement.style.setProperty('--accent', THEMES[theme].accent);
  }, [theme]);

  // Before the effect that adds the recurring entries: its write can be the one that fails.
  useEffect(() => onSaveError(() => notify('Stockage plein : la dernière modification sera perdue à la fermeture. Exportez une sauvegarde.')), [notify]);

  useEffect(() => {
    // The app open twice: without this, each copy would write its own state over the other's.
    const onOther = (e: StorageEvent) => {
      if (e.key === useStore.persist.getOptions().name) void useStore.persist.rehydrate();
    };
    window.addEventListener('storage', onOther);
    return () => window.removeEventListener('storage', onOther);
  }, []);

  useEffect(() => {
    const post = () => {
      const added = postRecurring(monthOf(today()));
      if (added) notify(added > 1 ? `${added} opérations récurrentes ajoutées` : '1 opération récurrente ajoutée');
    };
    post();
    let seen = today();
    // A phone can keep the app in the background for days, across the start of a month.
    const onShow = () => {
      if (document.visibilityState !== 'visible') return;
      post();
      const was = seen;
      seen = today();
      // A page left on the current day, month or year moves on with it; one picked in the past stays.
      setPeriod((p) => (was.startsWith(p) ? seen.slice(0, p.length) : p));
    };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, [postRecurring, notify]);

  const go = (next: Page) => {
    const box = pages.current?.getBoundingClientRect();
    if (next !== tab && box && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const back = PAGE_ORDER.indexOf(next) < PAGE_ORDER.indexOf(tab);
      setLeaving({ tab, back, top: box.top, left: box.left, width: box.width });
    }
    setTab(next);
    window.scrollTo({ top: 0 });
  };

  // The system back gesture leaves cash-flow like its arrow does.
  const openFlow = () => {
    history.pushState('flow', '');
    go('flow');
  };
  const onPop = useEffectEvent((e: PopStateEvent) => {
    // Back closes what is over the page first.
    if (tab === 'flow' && closeTopSheet()) {
      history.pushState('flow', '');
      return;
    }
    go(e.state === 'flow' ? 'flow' : 'history');
    // The arrow that had the focus is gone: back to the row that opened the page.
    requestAnimationFrame(() => document.querySelector<HTMLElement>('.door')?.focus({ preventScroll: true }));
  });
  useEffect(() => {
    const listener = (e: PopStateEvent) => onPop(e);
    // Sent by MainActivity before it goes back: preventing it keeps the page.
    const onAndroidBack = (e: Event) => closeTopSheet() && e.preventDefault();
    window.addEventListener('popstate', listener);
    window.addEventListener('androidback', onAndroidBack);
    return () => {
      window.removeEventListener('popstate', listener);
      window.removeEventListener('androidback', onAndroidBack);
    };
  }, []);

  const openTransaction = (t?: Transaction) => setTxSheet({ editing: t });

  const removeTransaction = (t: Transaction) => {
    deleteTransaction(t.id);
    setTxSheet(null);
    // A sheet left open would cover the toast and its undo: the page behind a modal dialog is inert.
    setEntriesSheet(null);
    notify('Opération supprimée', { label: 'Annuler', run: () => restoreTransaction(t) });
  };

  const screens: Record<Page, () => ReactNode> = {
    home: () => (
      <Home
        period={period}
        onPeriod={setPeriod}
        onOpen={openTransaction}
        onAdd={(kind) => setTxSheet({ kind })}
        onSeeAll={() => go('history')}
        onGoal={(editing) => setGoalSheet({ editing })}
        onCategory={setEntriesSheet}
        kind={kind}
        onKind={setKind}
      />
    ),
    history: () => (
      <History
        period={period}
        onPeriod={setPeriod}
        onOpen={openTransaction}
        onGoal={(editing) => setGoalSheet({ editing })}
        onFlow={openFlow}
      />
    ),
    flow: () => (
      <Flow
        period={period}
        onPeriod={setPeriod}
        kind={kind}
        onKind={setKind}
        onRecurring={(editing) => setRecurringSheet({ editing })}
        onCategory={setEntriesSheet}
      />
    ),
    categories: () => <Categories period={period} onEdit={(kind, editing) => setCatSheet({ kind, editing })} />,
    settings: () => <Settings notify={notify} />,
  };

  return (
    <>
      <AsciiBackground theme={theme} motion={motion} />

      {/* is-still drops the entrances of cards and charts along with the scene. */}
      <div className={motion ? 'app' : 'app is-still'}>
        {/* Pages stay in order in the DOM: moving a node would restart its animations and drop focus. */}
        <main ref={pages}>
          {PAGE_ORDER.filter((t) => t === tab || t === leaving?.tab).map((t) => {
            const out = t !== tab && leaving;
            const slide = out ? `page--leaving page--to-${out.back ? 'right' : 'left'}` : leaving ? `page--from-${leaving.back ? 'left' : 'right'}` : '';
            return (
              <div
                key={t}
                className={`page ${slide}`}
                style={out ? { top: out.top, left: out.left, width: out.width } : undefined}
                inert={Boolean(out)}
                onAnimationEnd={(e) => out && e.target === e.currentTarget && setLeaving(null)}
              >
                <header className={t === 'home' ? 'top top--home' : 'top'}>
                  {t === 'flow' && (
                    <button type="button" className="icon-button" autoFocus onClick={() => history.back()} aria-label="Retour au suivi">
                      <ChevronLeft aria-hidden="true" />
                    </button>
                  )}
                  <h1>{t === 'home' ? <Wordmark /> : TITLES[t]}</h1>
                </header>
                <div className="screen">{screens[t]()}</div>
              </div>
            );
          })}
        </main>
      </div>

      <BottomNav tab={tab === 'flow' ? 'history' : tab} hidden={tab === 'flow'} onChange={go} onAdd={() => openTransaction()} />

      <Sheet
        open={txSheet !== null}
        title={txSheet?.editing ? 'Modifier l’opération' : 'Nouvelle opération'}
        onClose={() => setTxSheet(null)}
      >
        <TransactionForm
          key={txSheet?.editing?.id ?? `new-${txSheet?.kind ?? 'expense'}`}
          editing={txSheet?.editing}
          kind={txSheet?.kind}
          day={unitOf(period) === 'day' ? period : undefined}
          onDelete={removeTransaction}
          onSaved={(t) => {
            if (txSheet?.editing) notify('Opération modifiée');
            else {
              const quip = pickQuip(t.kind, lastQuip.current);
              lastQuip.current = quip;
              const sign = t.kind === 'income' ? '+' : '−';
              setToast({ id: Date.now(), text: quip, figure: `${sign}${formatMoney(t.amount, currency)}`, tone: t.kind });
            }
            setTxSheet(null);
            // Follow the entry to its period, in the unit already picked.
            setPeriod((p) => t.date.slice(0, p.length));
            setKind(t.kind);
          }}
        />
      </Sheet>

      <Sheet open={entriesSheet !== null} title={entriesSheet?.title ?? ''} onClose={() => setEntriesSheet(null)}>
        {entriesSheet && (
          <CategoryEntries
            {...entriesSheet}
            period={period}
            onOpen={openTransaction}
            onRecurring={(editing) => setRecurringSheet({ editing })}
          />
        )}
      </Sheet>

      <Sheet
        open={catSheet !== null}
        title={catSheet?.editing ? 'Modifier la catégorie' : 'Nouvelle catégorie'}
        onClose={() => setCatSheet(null)}
      >
        {catSheet && (
          <CategoryForm
            key={catSheet.editing?.id ?? 'new'}
            kind={catSheet.kind}
            editing={catSheet.editing}
            onDone={(message) => {
              setCatSheet(null);
              notify(message);
            }}
          />
        )}
      </Sheet>

      <Sheet open={goalSheet !== null} title={goalSheet?.editing?.name ?? 'Nouvel objectif'} onClose={() => setGoalSheet(null)}>
        {goalSheet && (
          <GoalForm
            key={goalSheet.editing?.id ?? 'new'}
            editing={goalSheet.editing}
            onDone={(message, reached) => {
              setGoalSheet(null);
              if (!reached) return notify(message);
              setToast({ id: Date.now(), text: message, tone: 'income' });
              if (goalSheet?.editing) setBlast({ key: Date.now(), goalId: goalSheet.editing.id });
            }}
          />
        )}
      </Sheet>

      <Sheet
        open={recurringSheet !== null}
        title={recurringSheet?.editing ? 'Opération récurrente' : 'Nouvelle opération récurrente'}
        onClose={() => setRecurringSheet(null)}
      >
        {recurringSheet && (
          <RecurringForm
            key={recurringSheet.editing?.id ?? 'new'}
            editing={recurringSheet.editing}
            onDone={(message, added) => {
              setRecurringSheet(null);
              notify(message);
              if (!added) return;
              setPeriod((p) => `${added.month}-01`.slice(0, p.length));
              setKind(added.kind);
            }}
          />
        )}
      </Sheet>

      {blast && (
        // The theme's accent leads, then ink, the gain green and gold.
        <Explosion
          key={blast.key}
          goalId={blast.goalId}
          colors={[THEMES[theme].accent, '#e9ecf3', '#5cc28a', '#e0a526']}
          onEnd={() => setBlast(null)}
        />
      )}

      <Toast toast={toast} onDone={clearToast} />
    </>
  );
}
