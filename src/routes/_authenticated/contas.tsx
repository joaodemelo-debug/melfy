import { useState, type CSSProperties } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  Building2,
  Check,
  ChevronDown,
  CreditCard,
  DollarSign,
  Inbox,
  Pencil,
  Plus,
  Search,
  Smartphone,
  Trash2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { InstitutionMark, MOZAMBIQUE_INSTITUTIONS } from "@/components/institution-mark";
import { PageHeader } from "@/components/page-header";
import { UpgradeButton } from "@/components/upgrade-notice";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { isCardAccount, partitionAccountsAndCards } from "@/lib/accounts";
import {
  ACCOUNT_TYPE_LABELS,
  AccountType,
  computeFinancialSnapshot,
  findInstitutionById,
  getAllowedAccountTypesForInstitution,
  inferAccountType,
  isCardDomainAccount,
  isCreditCard,
  isDebitCard,
} from "@/lib/financial-domain";
import {
  useAccounts,
  useDeleteAccount,
  useLoanPayments,
  usePlan,
  useSaveAccount,
  useTransactions,
  useTransfer,
  type Account,
} from "@/lib/data";
import { num, todayISO } from "@/lib/format";
import { fmtMoney, usePrivacy } from "@/lib/privacy";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/contas")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Contas e Cartões — Melfy" },
      {
        name: "description",
        content: "Gerencie as suas contas, carteiras móveis, bancos e cartões.",
      },
      { property: "og:title", content: "Contas e Cartões — Melfy" },
      {
        property: "og:description",
        content: "Gerencie as suas contas, carteiras móveis, bancos e cartões.",
      },
    ],
  }),
  component: AccountsPage,
});

type AccountsTab = "contas" | "cartoes";

function AccountsPage() {
  const hidden = usePrivacy();
  const { data: allAccounts = [] } = useAccounts();
  const { data: txs = [] } = useTransactions();
  const { data: payments = [] } = useLoanPayments();
  const { can, accountLimit } = usePlan();
  const remove = useDeleteAccount();

  const [activeTab, setActiveTab] = useState<AccountsTab>("contas");
  const [edit, setEdit] = useState<{
    open: boolean;
    account?: Account | undefined;
    presetKind?: "account" | "card";
  }>({ open: false });
  const [transferOpen, setTransferOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Account | null>(null);

  const snapshot = computeFinancialSnapshot(allAccounts, txs, payments);
  const balances = snapshot.accountBalances;
  const { accounts: regularAccounts, cards } = partitionAccountsAndCards(allAccounts);

  const displayedItems = activeTab === "contas" ? regularAccounts : cards;
  const atLimit = allAccounts.length >= accountLimit;
  const transferAccounts = regularAccounts;

  function openNewForActiveTab() {
    if (atLimit) {
      toast.info("O plano Free permite até 2 contas ou cartões. Veja os planos para mais.");
      return;
    }
    setEdit({
      open: true,
      presetKind: activeTab === "cartoes" ? "card" : "account",
    });
  }

  const cardSubtitle =
    snapshot.totalCreditStatements > 0 || snapshot.totalCreditLimit > 0
      ? `Faturas: ${fmtMoney(snapshot.totalCreditStatements, hidden)} · Limite: ${fmtMoney(snapshot.totalCreditLimit, hidden)}`
      : "Débito espelha a conta vinculada sem duplicar o saldo";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contas e Cartões"
        subtitle={
          activeTab === "contas"
            ? `Gerencie as suas contas bancárias e carteiras · Disponível: ${fmtMoney(snapshot.totalAvailableBalance, hidden)}`
            : `Gerencie os seus cartões · ${cardSubtitle}`
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {can("transfers") && transferAccounts.length > 1 && (
              <Button
                variant="outline"
                className="min-h-11 gap-2 rounded-xl whitespace-nowrap shrink-0"
                onClick={() => setTransferOpen(true)}
              >
                <ArrowLeftRight className="size-4" /> Transferir
              </Button>
            )}
            <Button
              onClick={openNewForActiveTab}
              className="min-h-11 gap-2 rounded-xl px-5 font-bold whitespace-nowrap shrink-0"
            >
              <Plus className="size-4" />
              {activeTab === "cartoes" ? "Novo cartão" : "Nova conta"}
            </Button>
          </div>
        }
      />

      <div
        role="tablist"
        aria-label="Filtrar entre contas e cartões"
        className="flex flex-wrap items-center gap-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "contas"}
          onClick={() => setActiveTab("contas")}
          className={cn(
            "inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl px-5 text-sm font-bold whitespace-nowrap shrink-0 transition-all",
            activeTab === "contas"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "border border-[var(--border-hairline)] bg-[var(--surface-glass)] text-muted-foreground hover:text-foreground",
          )}
        >
          <DollarSign className="size-4" />
          <span>Contas</span>
          <span
            className={cn(
              "text-xs tabular-nums",
              activeTab === "contas" ? "text-primary-foreground/80" : "text-muted-foreground",
            )}
          >
            ({regularAccounts.length})
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "cartoes"}
          onClick={() => setActiveTab("cartoes")}
          className={cn(
            "inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl px-5 text-sm font-bold whitespace-nowrap shrink-0 transition-all",
            activeTab === "cartoes"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "border border-[var(--border-hairline)] bg-[var(--surface-glass)] text-muted-foreground hover:text-foreground",
          )}
        >
          <CreditCard className="size-4" />
          <span>Cartões</span>
          <span
            className={cn(
              "text-xs tabular-nums",
              activeTab === "cartoes" ? "text-primary-foreground/80" : "text-muted-foreground",
            )}
          >
            ({cards.length})
          </span>
        </button>
      </div>

      {atLimit && !can("multi_accounts") && (
        <p className="rounded-xl border border-dashed border-[var(--border-hairline)] px-4 py-3 text-sm text-muted-foreground">
          🔒 Precisa de mais de 2 contas ou cartões? O plano Avançado permite registos ilimitados e
          transferências.{" "}
          <UpgradeButton size="sm" variant="outline" className="ml-2">
            Fazer upgrade
          </UpgradeButton>
        </p>
      )}

      {displayedItems.length === 0 ? (
        <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-hairline)] px-4 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] text-muted-foreground">
            {activeTab === "cartoes" ? (
              <CreditCard className="size-6" />
            ) : (
              <Inbox className="size-6" />
            )}
          </span>
          <h2 className="mt-4 text-base font-bold text-foreground">
            {activeTab === "cartoes" ? "Nenhum cartão registado" : "Nenhuma conta registada"}
          </h2>
          <p className="mt-1.5 max-w-xs text-sm text-muted-foreground">
            {activeTab === "cartoes"
              ? "Adicione o seu primeiro cartão para acompanhar os gastos e o saldo."
              : "Adicione a sua primeira conta para acompanhar o saldo."}
          </p>
          <Button onClick={openNewForActiveTab} className="mt-5 gap-2 rounded-xl font-bold">
            <Plus className="size-4" />
            {activeTab === "cartoes" ? "Novo cartão" : "Nova conta"}
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {displayedItems.map((a) => {
            const domainType = inferAccountType(a);
            const debit = isDebitCard(a);
            const credit = isCreditCard(a);
            const linkedAccount = a.linked_account_id
              ? regularAccounts.find((r) => r.id === a.linked_account_id)
              : null;
            const limit = Math.max(0, num(a.credit_limit));
            const statement = Math.max(0, num(a.current_statement));

            return (
              <div
                key={a.id}
                className="melfy-digital-card min-h-[190px] text-white shadow-xl"
                style={
                  {
                    background: `linear-gradient(135deg, ${a.account_color ?? "#166534"}, #09130c 115%)`,
                    "--card-glow": a.account_color ?? "rgba(34, 197, 94, 0.45)",
                  } as CSSProperties
                }
              >
                <div className="relative flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/20 bg-white/15">
                      <InstitutionMark institution={a.institution ?? a.type} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-bold">{a.name}</p>
                      <p className="text-xs text-white/75">
                        {ACCOUNT_TYPE_LABELS[domainType]}
                        {a.is_savings && !debit && !credit ? " · Poupança" : ""}
                      </p>
                      {debit && (
                        <p className="mt-0.5 truncate text-[11px] font-medium text-white/80">
                          {linkedAccount ? `Espelha: ${linkedAccount.name}` : "Vincule a uma conta"}
                        </p>
                      )}
                      {credit && (a.closing_day || a.due_day) && (
                        <p className="mt-0.5 truncate text-[11px] font-medium text-white/80">
                          {[
                            a.closing_day ? `Fecha dia ${a.closing_day}` : null,
                            a.due_day ? `Vence dia ${a.due_day}` : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Editar"
                      className="melfy-card-glass-btn cursor-pointer"
                      onClick={() =>
                        setEdit({
                          open: true,
                          account: a,
                          presetKind: isCardAccount(a) ? "card" : "account",
                        })
                      }
                    >
                      <Pencil className="size-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Eliminar"
                      className="melfy-card-glass-btn cursor-pointer"
                      onClick={() => setDeleteTarget(a)}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>
                <div className="relative mt-7 flex items-end justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/65">
                      {credit ? "Fatura atual" : debit ? "Saldo espelhado" : "Saldo disponível"}
                    </p>
                    <p className="melfy-amount mt-1 text-2xl font-extrabold">
                      {credit
                        ? fmtMoney(statement, hidden)
                        : fmtMoney(balances.get(a.id) ?? 0, hidden)}
                    </p>
                    {credit && (
                      <p className="mt-0.5 text-[11px] text-white/75">
                        Limite disp.: {fmtMoney(Math.max(0, limit - statement), hidden)}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-xs tracking-[0.18em] text-white/65">•••• ••••</p>
                    <p className="mt-1 text-xs font-semibold text-white/85">
                      {a.account_number ? a.account_number.slice(-4) : "MELFY"}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AccountDialog
        key={`${edit.account?.id ?? "new"}-${edit.presetKind ?? "account"}-${String(edit.open)}`}
        state={edit}
        onClose={() => setEdit({ open: false })}
        onSavedKind={(savedKind) => setActiveTab(savedKind === "card" ? "cartoes" : "contas")}
        existingAccounts={allAccounts}
      />

      <TransferDialog
        key={String(transferOpen)}
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        accounts={transferAccounts}
      />

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteTarget && isCardAccount(deleteTarget) ? "Eliminar cartão?" : "Eliminar conta?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Tem a certeza que pretende eliminar &ldquo;{deleteTarget?.name}&rdquo;? As
              movimentações associadas permanecerão no histórico.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!deleteTarget) return;
                const wasCard = isCardAccount(deleteTarget);
                try {
                  await remove.mutateAsync(deleteTarget.id);
                  toast.success(wasCard ? "Cartão eliminado." : "Conta eliminada.");
                  setDeleteTarget(null);
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Não foi possível eliminar.");
                }
              }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function AccountDialog({
  state,
  onClose,
  presetSavings = false,
  onSavedKind,
  existingAccounts: passedAccounts,
}: {
  state: { open: boolean; account?: Account | undefined; presetKind?: "account" | "card" };
  onClose: () => void;
  presetSavings?: boolean;
  onSavedKind?: (kind: "account" | "card") => void;
  existingAccounts?: Account[];
}) {
  const { data: fetchedAccounts = [] } = useAccounts();
  const allAccounts = passedAccounts ?? fetchedAccounts;
  const linkableAccounts = allAccounts.filter(
    (item) => !isCardDomainAccount(item) && item.id !== state.account?.id,
  );
  const save = useSaveAccount();
  const a = state.account;
  const isCardMode = a ? isCardAccount(a) : state.presetKind === "card";

  const initialInstitution = findInstitutionById(
    a?.institution ??
      (isCardMode
        ? "bim"
        : a?.type === "emola"
          ? "emola"
          : a?.type === "mkesh"
            ? "mkesh"
            : a?.type === "dinheiro"
              ? "cash"
              : a?.type === "banco"
                ? "other"
                : "mpesa"),
  ).id;

  const initialDomainType: AccountType = a
    ? inferAccountType(a)
    : isCardMode
      ? AccountType.DEBIT_CARD
      : (getAllowedAccountTypesForInstitution(initialInstitution, "account")[0] ??
        AccountType.MOBILE_WALLET);

  const [name, setName] = useState(a?.name ?? (presetSavings ? "Cofre de poupança" : ""));
  const [accountKind, setAccountKind] = useState<AccountType>(
    presetSavings && !isCardMode ? AccountType.SAVINGS : initialDomainType,
  );
  const [initial, setInitial] = useState(a ? String(a.initial_balance) : "0");
  const [isSavings, setIsSavings] = useState(a?.is_savings ?? presetSavings);
  const [institution, setInstitution] = useState(initialInstitution);
  const [linkedAccountId, setLinkedAccountId] = useState(
    a?.linked_account_id ?? linkableAccounts[0]?.id ?? "",
  );
  const [creditLimit, setCreditLimit] = useState(a?.credit_limit ? String(a.credit_limit) : "0");
  const [currentStatement, setCurrentStatement] = useState(
    a?.current_statement ? String(a.current_statement) : "0",
  );
  const [closingDay, setClosingDay] = useState(a?.closing_day ? String(a.closing_day) : "");
  const [dueDay, setDueDay] = useState(a?.due_day ? String(a.due_day) : "");
  const [accountNumber, setAccountNumber] = useState(a?.account_number ?? "");
  const [color, setColor] = useState(a?.account_color ?? (isCardMode ? "#bd1744" : "#e31b36"));
  const [icon, setIcon] = useState(a?.account_icon ?? (isCardMode ? "card" : "wallet"));
  const [query, setQuery] = useState("");
  const [bankPickerOpen, setBankPickerOpen] = useState(false);

  const selected = findInstitutionById(institution);
  const availableInstitutions = MOZAMBIQUE_INSTITUTIONS.filter((bank) =>
    isCardMode ? bank.allowedCardTypes.length > 0 : bank.allowedAccountTypes.length > 0,
  );
  const matches = availableInstitutions.filter((bank) =>
    (bank.name + " " + bank.provider)
      .toLocaleLowerCase("pt")
      .includes(query.toLocaleLowerCase("pt")),
  );
  const allowedTypes = getAllowedAccountTypesForInstitution(
    institution,
    isCardMode ? "card" : "account",
  );
  const effectiveKind = allowedTypes.includes(accountKind)
    ? accountKind
    : (allowedTypes[0] ?? (isCardMode ? AccountType.DEBIT_CARD : AccountType.OTHER));

  function chooseInstitution(id: string) {
    const bank = findInstitutionById(id);
    setInstitution(bank.id);
    setColor(bank.color);
    if (!name.trim() || MOZAMBIQUE_INSTITUTIONS.some((item) => item.name === name)) {
      setName(isCardMode ? `Cartão ${bank.name}` : bank.name);
    }
    const nextAllowed = getAllowedAccountTypesForInstitution(
      bank.id,
      isCardMode ? "card" : "account",
    );
    if (!nextAllowed.includes(accountKind) && nextAllowed[0]) {
      setAccountKind(nextAllowed[0]);
      setIsSavings(nextAllowed[0] === AccountType.SAVINGS);
    }
    setBankPickerOpen(false);
    setQuery("");
  }

  function parseDecimal(raw: string): number {
    return Number(raw.replace(/\s/g, "").replace(",", ".")) || 0;
  }

  function parseDay(raw: string): number | null {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    return Number.isInteger(n) ? n : NaN;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error(isCardMode ? "Indique o nome do cartão." : "Indique o nome da conta.");
      return;
    }
    const isDebit = effectiveKind === AccountType.DEBIT_CARD;
    const isCredit = effectiveKind === AccountType.CREDIT_CARD;
    const finalIcon = isCardMode ? "card" : icon === "card" ? "wallet" : icon;

    try {
      await save.mutateAsync({
        id: a?.id,
        name: name.trim(),
        type: a?.type ?? "",
        account_kind: effectiveKind,
        initial_balance: isDebit || isCredit ? 0 : parseDecimal(initial),
        is_savings:
          isDebit || isCredit ? false : effectiveKind === AccountType.SAVINGS || isSavings,
        institution,
        account_number: accountNumber.trim() || null,
        account_color: color,
        account_icon: finalIcon,
        linked_account_id: isDebit ? linkedAccountId || null : null,
        credit_limit: isCredit ? parseDecimal(creditLimit) : 0,
        current_statement: isCredit ? parseDecimal(currentStatement) : 0,
        closing_day: isCredit ? parseDay(closingDay) : null,
        due_day: isCredit ? parseDay(dueDay) : null,
      });
      toast.success(isCardMode ? "Cartão guardado." : "Conta guardada.");
      onSavedKind?.(isCardMode ? "card" : "account");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível guardar.");
    }
  }

  const isDebitMode = effectiveKind === AccountType.DEBIT_CARD;
  const isCreditMode = effectiveKind === AccountType.CREDIT_CARD;

  return (
    <Dialog open={state.open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {a
              ? isCardMode
                ? "Editar cartão"
                : "Editar conta"
              : isCardMode
                ? "Adicionar cartão"
                : "Adicionar conta ou carteira"}
          </DialogTitle>
          <DialogDescription>
            {isCardMode
              ? "Separe cartões de débito (espelham uma conta) de cartões de crédito (limite e fatura)."
              : "Escolha a instituição para ver apenas os tipos de conta válidos."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>Banco ou instituição financeira</Label>
            <button
              type="button"
              onClick={() => setBankPickerOpen((open) => !open)}
              className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-input bg-background p-3 text-left hover:bg-muted/50"
            >
              <InstitutionMark institution={institution} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{selected.name}</span>
                <span className="block text-xs text-muted-foreground">{selected.provider}</span>
              </span>
              <ChevronDown className="size-4 text-muted-foreground" />
            </button>
            {bankPickerOpen && (
              <div className="rounded-2xl border bg-card p-3 shadow-lg">
                <div className="relative mb-2">
                  <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Digite o nome da instituição"
                    className="pl-9"
                  />
                </div>
                <div className="max-h-56 space-y-1 overflow-y-auto">
                  {matches.map((bank) => (
                    <button
                      key={bank.id}
                      type="button"
                      onClick={() => chooseInstitution(bank.id)}
                      className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-muted"
                    >
                      <InstitutionMark institution={bank.id} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{bank.name}</span>
                        <span className="block text-xs text-muted-foreground">{bank.provider}</span>
                      </span>
                      {institution === bank.id && <Check className="size-4 text-primary" />}
                    </button>
                  ))}
                  {matches.length === 0 && (
                    <p className="px-2 py-4 text-center text-sm text-muted-foreground">
                      Nenhuma instituição encontrada.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="acc-name">{isCardMode ? "Nome do cartão" : "Nome da conta"}</Label>
            <Input
              id="acc-name"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                isCardMode ? "Ex.: Cartão BCI, Millennium Gold" : "Ex.: M-Pesa pessoal, BCI salário"
              }
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{isCardMode ? "Tipo de cartão" : "Tipo de conta"}</Label>
              <Select
                value={effectiveKind}
                disabled={allowedTypes.length === 1}
                onValueChange={(v) => {
                  const next = v as AccountType;
                  setAccountKind(next);
                  if (next === AccountType.SAVINGS) setIsSavings(true);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o tipo" />
                </SelectTrigger>
                <SelectContent>
                  {allowedTypes.map((option) => (
                    <SelectItem key={option} value={option}>
                      {ACCOUNT_TYPE_LABELS[option]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {!isCardMode && (
              <div className="space-y-1.5">
                <Label htmlFor="acc-initial">Saldo inicial (MZN)</Label>
                <Input
                  id="acc-initial"
                  inputMode="decimal"
                  className="tnum"
                  value={initial}
                  onChange={(e) => setInitial(e.target.value)}
                  placeholder="0,00"
                />
              </div>
            )}
          </div>

          {!isCardMode && (
            <p className="-mt-2 text-xs text-muted-foreground">
              {selected.kind === "mobile"
                ? `${selected.name} usa exclusivamente o tipo Carteira móvel.`
                : "O saldo inicial positivo é reconhecido como entrada no mês em que a conta é criada."}
            </p>
          )}

          {isDebitMode && (
            <div className="space-y-2 rounded-2xl border border-dashed p-3">
              <div className="space-y-1.5">
                <Label>Conta vinculada (obrigatório)</Label>
                <Select value={linkedAccountId} onValueChange={setLinkedAccountId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione a conta bancária" />
                  </SelectTrigger>
                  <SelectContent>
                    {linkableAccounts.length === 0 ? (
                      <SelectItem value="__none__" disabled>
                        Crie primeiro uma conta bancária
                      </SelectItem>
                    ) : (
                      linkableAccounts.map((acc) => (
                        <SelectItem key={acc.id} value={acc.id}>
                          {acc.name}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
              <p className="text-xs text-muted-foreground">
                Este cartão espelha automaticamente o saldo da conta vinculada e não duplica valores
                no total consolidado.
              </p>
            </div>
          )}

          {isCreditMode && (
            <div className="space-y-3 rounded-2xl border border-dashed p-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cc-limit">Limite de crédito (MZN)</Label>
                  <Input
                    id="cc-limit"
                    inputMode="decimal"
                    className="tnum"
                    value={creditLimit}
                    onChange={(e) => setCreditLimit(e.target.value)}
                    placeholder="0,00"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cc-statement">Fatura atual (MZN)</Label>
                  <Input
                    id="cc-statement"
                    inputMode="decimal"
                    className="tnum"
                    value={currentStatement}
                    onChange={(e) => setCurrentStatement(e.target.value)}
                    placeholder="0,00"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cc-closing">Dia de fecho (1–31)</Label>
                  <Input
                    id="cc-closing"
                    inputMode="numeric"
                    value={closingDay}
                    onChange={(e) => setClosingDay(e.target.value)}
                    placeholder="Ex.: 20"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cc-due">Dia de vencimento (1–31)</Label>
                  <Input
                    id="cc-due"
                    inputMode="numeric"
                    value={dueDay}
                    onChange={(e) => setDueDay(e.target.value)}
                    placeholder="Ex.: 5"
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                O limite não entra no saldo disponível; apenas a fatura atual entra como passivo.
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="acc-number">
              {isCardMode ? "Últimos 4 dígitos do cartão (opcional)" : selected.identifierLabel}
            </Label>
            <Input
              id="acc-number"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder={isCardMode ? "Ex.: 4821" : selected.identifierPlaceholder}
              maxLength={50}
              autoComplete="off"
            />
            <p className="text-xs text-muted-foreground">
              {isCardMode
                ? "Apenas os últimos 4 dígitos ficam visíveis no cartão."
                : "Apenas os últimos dígitos ficam visíveis no resumo."}
            </p>
          </div>

          <div className="space-y-2 rounded-2xl border p-3">
            <Label>{isCardMode ? "Cor do cartão" : "Cor e ícone da conta"}</Label>
            <div className="flex flex-wrap items-center gap-2">
              {[
                "#e31b36",
                "#f5a623",
                "#f5c928",
                "#bd1744",
                "#d97927",
                "#0875bd",
                "#16844a",
                "#1768a9",
                "#00a5a8",
                "#166534",
                "#68756a",
              ].map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  aria-label={"Selecionar cor " + swatch}
                  onClick={() => setColor(swatch)}
                  className={
                    "size-8 rounded-full border-2 " +
                    (color === swatch
                      ? "border-foreground ring-2 ring-primary/40 ring-offset-2"
                      : "border-transparent")
                  }
                  style={{ backgroundColor: swatch }}
                />
              ))}
              <input
                aria-label="Cor personalizada"
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="size-9 cursor-pointer rounded-lg border-0 bg-transparent p-0"
              />
            </div>

            {!isCardMode && (
              <div className="flex gap-2">
                {[
                  { id: "wallet", label: "Carteira", Icon: Wallet },
                  { id: "bank", label: "Banco", Icon: Building2 },
                  { id: "mobile", label: "Móvel", Icon: Smartphone },
                ].map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setIcon(id)}
                    aria-pressed={icon === id}
                    className={
                      "flex flex-1 flex-col items-center gap-1 rounded-xl border p-2 text-xs " +
                      (icon === id
                        ? "border-primary bg-accent text-accent-foreground"
                        : "border-border hover:bg-muted")
                    }
                  >
                    <Icon className="size-4" />
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {!isCardMode && selected.kind !== "mobile" && (
            <div className="flex items-center justify-between rounded-xl border px-3 py-3">
              <span className="text-sm">🐷 Conta de poupança</span>
              <Switch checked={isSavings} onCheckedChange={setIsSavings} />
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "A guardar…" : isCardMode ? "Guardar cartão" : "Guardar conta"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TransferDialog({
  open,
  onClose,
  accounts,
}: {
  open: boolean;
  onClose: () => void;
  accounts: Account[];
}) {
  const transfer = useTransfer();
  const [from, setFrom] = useState(accounts[0]?.id ?? "");
  const [to, setTo] = useState(accounts[1]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const v = Number(amount.replace(",", "."));
    if (!from || !to || from === to) {
      toast.error("Escolha duas contas diferentes.");
      return;
    }
    if (!Number.isFinite(v) || v <= 0) {
      toast.error("Indique um valor válido.");
      return;
    }
    const n = (id: string) => accounts.find((a) => a.id === id)?.name ?? "";
    try {
      await transfer.mutateAsync({
        from,
        to,
        amount: v,
        date,
        description: `Transferência ${n(from)} → ${n(to)}`,
      });
      toast.success("Transferência registada.");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível transferir.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Transferir entre contas</DialogTitle>
          <DialogDescription>Não conta como entrada nem como despesa.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {[
            ["De", from, setFrom],
            ["Para", to, setTo],
          ].map(([label, val, set]) => (
            <div key={label as string} className="space-y-1.5">
              <Label>{label as string}</Label>
              <Select value={val as string} onValueChange={set as (v: string) => void}>
                <SelectTrigger>
                  <SelectValue placeholder="Conta" />
                </SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name} · {ACCOUNT_TYPE_LABELS[inferAccountType(a)]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="tr-amount">Valor (MZN)</Label>
              <Input
                id="tr-amount"
                inputMode="decimal"
                className="tnum"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tr-date">Data</Label>
              <Input
                id="tr-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={transfer.isPending}>
              Transferir
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
