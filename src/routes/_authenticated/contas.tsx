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
  Lock,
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
import {
  ACCOUNT_TYPE_LABELS,
  getInstitutionPreset,
  isCardAccount,
  normalizeAccountWithPreset,
  partitionAccountsAndCards,
} from "@/lib/accounts";
import {
  ACCOUNT_TYPES,
  accountBalances,
  useAccounts,
  useDeleteRow,
  useLoanPayments,
  usePlan,
  useSaveAccount,
  useTransactions,
  useTransfer,
  type Account,
} from "@/lib/data";
import { todayISO } from "@/lib/format";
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

const ACCOUNT_ONLY_KIND_OPTIONS = [
  { id: "corrente", label: "Conta corrente" },
  { id: "poupanca", label: "Conta poupança" },
  { id: "carteira_movel", label: "Carteira móvel" },
  { id: "dinheiro", label: "Dinheiro em mão" },
  { id: "outro", label: "Outra" },
] as const;

const ALL_KIND_LABELS: Record<string, string> = ACCOUNT_TYPE_LABELS;

type AccountsTab = "contas" | "cartoes";

function AccountsPage() {
  const hidden = usePrivacy();
  const { data: allAccounts = [] } = useAccounts();
  const { data: txs = [] } = useTransactions();
  const { data: payments = [] } = useLoanPayments();
  const { can, accountLimit } = usePlan();
  const remove = useDeleteRow("accounts");

  const [activeTab, setActiveTab] = useState<AccountsTab>("contas");
  const [edit, setEdit] = useState<{
    open: boolean;
    account?: Account | undefined;
    presetKind?: "account" | "card";
  }>({ open: false });
  const [transferOpen, setTransferOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Account | null>(null);

  const balances = accountBalances(allAccounts, txs, payments);
  const { accounts: regularAccounts, cards } = partitionAccountsAndCards(allAccounts);

  const displayedItems = activeTab === "contas" ? regularAccounts : cards;
  const tabTotal = displayedItems.reduce((sum, item) => sum + (balances.get(item.id) ?? 0), 0);
  const atLimit = allAccounts.length >= accountLimit;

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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Contas e Cartões"
        subtitle={
          activeTab === "contas"
            ? `Gerencie as suas contas bancárias e carteiras · Total: ${fmtMoney(tabTotal, hidden)}`
            : `Gerencie os seus cartões registados · Total: ${fmtMoney(tabTotal, hidden)}`
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            {can("transfers") && allAccounts.length > 1 && (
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
          {displayedItems.map((a) => (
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
                    <p className="text-xs text-white/70">
                      {ALL_KIND_LABELS[a.type] ?? ACCOUNT_TYPES[a.type]?.label ?? a.type}
                      {a.is_savings ? " · Poupança" : ""}
                    </p>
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
                    {isCardAccount(a) ? "Saldo / limite" : "Saldo disponível"}
                  </p>
                  <p className="melfy-amount mt-1 text-2xl font-extrabold">
                    {fmtMoney(balances.get(a.id) ?? 0, hidden)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs tracking-[0.18em] text-white/65">•••• ••••</p>
                  <p className="mt-1 text-xs font-semibold text-white/85">
                    {a.account_number ? a.account_number.slice(-4) : "MELFY"}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <AccountDialog
        key={`${edit.account?.id ?? "new"}-${edit.presetKind ?? "account"}-${String(edit.open)}`}
        state={edit}
        onClose={() => setEdit({ open: false })}
        onSavedKind={(savedKind) => setActiveTab(savedKind === "card" ? "cartoes" : "contas")}
      />

      <TransferDialog
        key={String(transferOpen)}
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        accounts={allAccounts}
      />

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {deleteTarget && isCardAccount(deleteTarget) ? "Eliminar cartão?" : "Eliminar conta?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Tem a certeza que pretende eliminar &ldquo;{deleteTarget?.name}&rdquo;? As
              movimentações associadas permanecerão no histórico sem conta ligada.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!deleteTarget) return;
                const wasCard = isCardAccount(deleteTarget);
                await remove.mutateAsync(deleteTarget.id);
                toast.success(wasCard ? "Cartão eliminado." : "Conta eliminada.");
                setDeleteTarget(null);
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
}: {
  state: { open: boolean; account?: Account | undefined; presetKind?: "account" | "card" };
  onClose: () => void;
  presetSavings?: boolean;
  onSavedKind?: (kind: "account" | "card") => void;
}) {
  const save = useSaveAccount();
  const a = state.account;
  const isCardMode = a ? isCardAccount(a) : state.presetKind === "card";

  const initialInstitution =
    a?.institution ??
    (isCardMode
      ? "bim"
      : a?.type === "emola"
        ? "emola"
        : a?.type === "mkesh"
          ? "mkesh"
          : a?.type === "dinheiro" || presetSavings
            ? "cash"
            : a?.type === "banco"
              ? "other"
              : "mpesa");
  const initialPreset = getInstitutionPreset(initialInstitution);
  const initialNormalized = normalizeAccountWithPreset({
    institution: initialInstitution,
    type: a?.type ?? initialPreset.defaultType,
    account_icon: a?.account_icon ?? initialPreset.defaultIcon,
    isCardMode,
  });

  const [name, setName] = useState(a?.name ?? (presetSavings ? "Cofre de poupança" : ""));
  const [institution, setInstitution] = useState(initialInstitution);
  const [type, setType] = useState(initialNormalized.type);
  const [initial, setInitial] = useState(a ? String(a.initial_balance) : "0");
  const [isSavings, setIsSavings] = useState(a?.is_savings ?? presetSavings);
  const [accountNumber, setAccountNumber] = useState(a?.account_number ?? "");
  const [color, setColor] = useState(a?.account_color ?? (isCardMode ? "#bd1744" : "#e31b36"));
  const [icon, setIcon] = useState(initialNormalized.account_icon);
  const [query, setQuery] = useState("");
  const [bankPickerOpen, setBankPickerOpen] = useState(false);

  const selected =
    MOZAMBIQUE_INSTITUTIONS.find((bank) => bank.id === institution) ?? MOZAMBIQUE_INSTITUTIONS[12];
  const preset = getInstitutionPreset(institution);
  const allowedTypeOptions = ACCOUNT_ONLY_KIND_OPTIONS.filter((opt) =>
    preset.allowedTypes.includes(opt.id),
  );
  const matches = MOZAMBIQUE_INSTITUTIONS.filter((bank) =>
    (bank.name + " " + bank.provider)
      .toLocaleLowerCase("pt")
      .includes(query.toLocaleLowerCase("pt")),
  );

  function chooseInstitution(id: string) {
    const bank =
      MOZAMBIQUE_INSTITUTIONS.find((item) => item.id === id) ?? MOZAMBIQUE_INSTITUTIONS[12];
    const nextPreset = getInstitutionPreset(bank.id);
    setInstitution(bank.id);
    setColor(bank.color);
    if (!name.trim() || MOZAMBIQUE_INSTITUTIONS.some((item) => item.name === name)) {
      setName(isCardMode ? `Cartão ${bank.name}` : bank.name);
    }
    if (!isCardMode) {
      setType(nextPreset.defaultType);
      setIcon(nextPreset.defaultIcon);
    }
    setBankPickerOpen(false);
    setQuery("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error(isCardMode ? "Indique o nome do cartão." : "Indique o nome da conta.");
      return;
    }
    const normalized = normalizeAccountWithPreset({
      institution,
      type,
      account_icon: icon,
      isCardMode,
    });

    try {
      await save.mutateAsync({
        id: a?.id,
        name: name.trim(),
        type: normalized.type,
        initial_balance: Number(initial.replace(/\s/g, "").replace(",", ".")) || 0,
        is_savings: isCardMode ? false : isSavings,
        institution,
        account_number: accountNumber.trim() || null,
        account_color: color,
        account_icon: normalized.account_icon,
      });
      toast.success(isCardMode ? "Cartão guardado." : "Conta guardada.");
      onSavedKind?.(isCardMode ? "card" : "account");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível guardar.");
    }
  }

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
              ? "Registe um cartão bancário ou virtual para acompanhar movimentos e saldo."
              : "Organize as suas contas bancárias, carteiras móveis e dinheiro em mão."}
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
                    placeholder="Digite o nome do banco"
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

          <div className={cn("grid gap-4", !isCardMode && "sm:grid-cols-2")}>
            {!isCardMode && (
              <div className="space-y-1.5">
                <Label className="inline-flex items-center gap-1.5">
                  <span>Tipo de conta</span>
                  {preset.typeLocked && <Lock className="size-3 text-muted-foreground" />}
                </Label>
                <Select value={type} onValueChange={setType} disabled={preset.typeLocked}>
                  <SelectTrigger disabled={preset.typeLocked}>
                    <SelectValue placeholder="Selecione o tipo" />
                  </SelectTrigger>
                  <SelectContent>
                    {allowedTypeOptions.map((option) => (
                      <SelectItem key={option.id} value={option.id}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="acc-initial">
                {isCardMode ? "Saldo / limite inicial (MZN)" : "Saldo inicial (MZN)"}
              </Label>
              <Input
                id="acc-initial"
                inputMode="decimal"
                className="tnum"
                value={initial}
                onChange={(e) => setInitial(e.target.value)}
                placeholder="0,00"
              />
            </div>
          </div>
          {!isCardMode && preset.hint && (
            <p className="-mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="size-3 shrink-0" />
              <span>
                {selected.name}: {preset.hint}
              </span>
            </p>
          )}
          <p className="-mt-2 text-xs text-muted-foreground">
            O saldo inicial positivo é reconhecido como entrada no mês em que a conta é criada.
          </p>

          <div className="space-y-1.5">
            <Label htmlFor="acc-number">
              {isCardMode ? "Últimos 4 dígitos do cartão (opcional)" : preset.numberLabel}
            </Label>
            <Input
              id="acc-number"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder={isCardMode ? "Ex.: 4821" : preset.numberPlaceholder}
              maxLength={50}
              autoComplete="off"
            />
            <p className="text-xs text-muted-foreground">
              Apenas os últimos 4 dígitos ficam visíveis no cartão.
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
              <div className="space-y-1.5">
                <div className="flex gap-2">
                  {[
                    { id: "wallet", label: "Carteira", Icon: Wallet },
                    { id: "bank", label: "Banco", Icon: Building2 },
                    { id: "mobile", label: "Móvel", Icon: Smartphone },
                  ].map(({ id, label, Icon }) => {
                    const isSelected = icon === id;
                    const isLockedOut = preset.iconLocked && !isSelected;
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={preset.iconLocked}
                        onClick={() => setIcon(id)}
                        aria-pressed={isSelected}
                        className={cn(
                          "flex flex-1 flex-col items-center gap-1 rounded-xl border p-2 text-xs transition-opacity",
                          isSelected
                            ? "border-primary bg-accent text-accent-foreground"
                            : "border-border hover:bg-muted",
                          preset.iconLocked && "cursor-not-allowed",
                          isLockedOut && "opacity-40 hover:bg-transparent",
                        )}
                      >
                        <Icon className="size-4" />
                        <span className="inline-flex items-center gap-1">
                          {label}
                          {preset.iconLocked && isSelected && (
                            <Lock className="size-3 text-current opacity-70" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {!isCardMode && (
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
                      {ACCOUNT_TYPES[a.type]?.emoji} {a.name}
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
