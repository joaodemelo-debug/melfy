import { UpgradeButton } from "@/components/upgrade-notice";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FocusEvent,
  type ReactNode,
} from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeftRight, Camera, ChevronDown, Plus, X } from "lucide-react";
import { todayISO, num } from "@/lib/format";
import { fmtMoney, usePrivacy } from "@/lib/privacy";
import {
  accountBalances,
  useCategories,
  useSaveTransaction,
  useSaveCategory,
  useAccounts,
  useTransactions,
  useLoanPayments,
  usePlan,
  useTransfer,
  uploadReceipt,
  type Transaction,
} from "@/lib/data";
import { cn } from "@/lib/utils";
import {
  TransactionType,
  isCategoryCompatibleWithType,
  isCreditCard,
  isDebitCard,
  resolveEffectiveAccountId,
} from "@/lib/financial-domain";

type TxType = "income" | "expense" | "transfer";

type Ctx = {
  openTransaction: (type?: TxType, tx?: Transaction) => void;
};

const MovementsContext = createContext<Ctx | null>(null);

export function useMovements(): Ctx {
  const ctx = useContext(MovementsContext);
  if (!ctx) throw new Error("useMovements deve ser usado dentro de MovementsProvider");
  return ctx;
}

export function MovementsProvider({ children }: { children: ReactNode }) {
  const [txState, setTxState] = useState<{
    open: boolean;
    type: TxType;
    tx?: Transaction | undefined;
  }>({
    open: false,
    type: "expense",
  });

  const value = useMemo<Ctx>(
    () => ({
      openTransaction: (type = "expense", tx) => setTxState({ open: true, type, tx }),
    }),
    [],
  );

  return (
    <MovementsContext.Provider value={value}>
      {children}
      <TransactionSheet
        key={`tx-${txState.tx?.id ?? txState.type}-${String(txState.open)}`}
        state={txState}
        onClose={() => setTxState((s) => ({ ...s, open: false }))}
      />
    </MovementsContext.Provider>
  );
}

const NONE = "__none__";

function useSheetViewport(open: boolean): {
  keyboardOpen: boolean;
  style: CSSProperties | undefined;
} {
  const [viewport, setViewport] = useState<{
    keyboardOpen: boolean;
    style: CSSProperties | undefined;
  }>({ keyboardOpen: false, style: undefined });

  useEffect(() => {
    if (!open || typeof window === "undefined") {
      setViewport({ keyboardOpen: false, style: undefined });
      return;
    }

    const update = () => {
      const vp = window.visualViewport;
      if (!vp) {
        setViewport({ keyboardOpen: false, style: undefined });
        return;
      }
      const layoutHeight = window.innerHeight;
      const keyboardOffset = Math.max(0, Math.round(layoutHeight - vp.height - vp.offsetTop));
      const keyboardOpen = layoutHeight - vp.height > 100 || keyboardOffset > 40 || vp.height < 540;
      const maxHeight = Math.max(240, Math.floor(vp.height - (keyboardOpen ? 10 : 20)));

      setViewport({
        keyboardOpen,
        style: {
          bottom: keyboardOffset > 0 ? `${keyboardOffset}px` : undefined,
          maxHeight: `${maxHeight}px`,
        },
      });
    };

    update();
    const vp = window.visualViewport;
    vp?.addEventListener("resize", update);
    vp?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      vp?.removeEventListener("resize", update);
      vp?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [open]);

  return viewport;
}

function handleFormFocusCapture(event: FocusEvent<HTMLFormElement>) {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  if (!["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)) return;
  window.setTimeout(() => {
    target.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, 120);
}

function TransactionSheet({
  state,
  onClose,
}: {
  state: { open: boolean; type: TxType; tx?: Transaction | undefined };
  onClose: () => void;
}) {
  const { data: categories = [] } = useCategories();
  const { data: accounts = [] } = useAccounts();
  const { data: transactions = [] } = useTransactions();
  const { data: loanPayments = [] } = useLoanPayments();
  const { can } = usePlan();
  const hidden = usePrivacy();
  const save = useSaveTransaction();
  const transfer = useTransfer();
  const saveCategory = useSaveCategory();
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const tx = state.tx;
  const isEditing = Boolean(tx);
  const sheetViewport = useSheetViewport(state.open);

  const balances = useMemo(
    () => accountBalances(accounts, transactions, loanPayments),
    [accounts, transactions, loanPayments],
  );

  const initialType: TxType =
    tx?.type === "income" || tx?.type === "expense" ? (tx.type as TxType) : state.type;

  const [type, setType] = useState<TxType>(initialType);
  const [amount, setAmount] = useState(tx ? String(num(tx.amount)) : "");
  const [description, setDescription] = useState(tx?.description ?? "");
  const [date, setDate] = useState(tx?.tx_date ?? todayISO());
  const [categoryId, setCategoryId] = useState(tx?.category_id ?? NONE);
  const [accountId, setAccountId] = useState(tx?.account_id ?? accounts[0]?.id ?? NONE);
  const [fromAccountId, setFromAccountId] = useState(accounts[0]?.id ?? "");
  const [toAccountId, setToAccountId] = useState(accounts[1]?.id ?? "");
  const [notes, setNotes] = useState(tx?.notes ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [showExtras, setShowExtras] = useState(Boolean(tx?.notes || tx?.image_path));
  const [uploading, setUploading] = useState(false);

  const realAccounts = useMemo(() => accounts.filter((a) => !isCreditCard(a)), [accounts]);
  const transferAccounts = useMemo(
    () => accounts.filter((a) => !isCreditCard(a) && !isDebitCard(a)),
    [accounts],
  );

  const accountLabel = (id: string) => {
    const acc = accounts.find((a) => a.id === id);
    if (!acc) return "";
    if (isDebitCard(acc) && acc.linked_account_id) {
      const linked = accounts.find((a) => a.id === acc.linked_account_id);
      return linked ? `${acc.name} (espelha ${linked.name})` : acc.name;
    }
    return acc.name;
  };

  const resolvedFromId = transferAccounts.some((a) => a.id === fromAccountId)
    ? fromAccountId
    : (transferAccounts[0]?.id ?? "");
  const resolvedToId = transferAccounts.some((a) => a.id === toAccountId && a.id !== resolvedFromId)
    ? toAccountId
    : (transferAccounts.find((a) => a.id !== resolvedFromId)?.id ?? "");

  const txDomainType =
    type === "income"
      ? TransactionType.INCOME
      : type === "transfer"
        ? TransactionType.TRANSFER
        : TransactionType.EXPENSE;
  const categoryKind: "expense" | "income" = type === "income" ? "income" : "expense";
  const options = categories.filter((c) => isCategoryCompatibleWithType(c.kind, txDomainType));

  function switchType(nextType: TxType) {
    if (nextType === type) return;
    if (isEditing && nextType === "transfer") return;
    setType(nextType);
    if (nextType === "expense" || nextType === "income") {
      const nextDomain = nextType === "income" ? TransactionType.INCOME : TransactionType.EXPENSE;
      const currentCat = categories.find((c) => c.id === categoryId);
      if (currentCat && !isCategoryCompatibleWithType(currentCat.kind, nextDomain)) {
        setCategoryId(NONE);
      }
    }
  }

  function handleFromChange(nextFrom: string) {
    if (nextFrom === resolvedToId) {
      setToAccountId(resolvedFromId);
    }
    setFromAccountId(nextFrom);
  }

  function handleToChange(nextTo: string) {
    if (nextTo === resolvedFromId) {
      setFromAccountId(resolvedToId);
    }
    setToAccountId(nextTo);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(amount.replace(",", "."));

    if (type === "transfer") {
      if (!can("transfers")) return;
      const effFrom = resolveEffectiveAccountId(resolvedFromId, accounts);
      const effTo = resolveEffectiveAccountId(resolvedToId, accounts);
      if (!effFrom || !effTo || effFrom === effTo) {
        toast.error("Escolha duas contas diferentes.");
        return;
      }
      if (!Number.isFinite(value) || value <= 0) {
        toast.error("Indique um valor válido.");
        return;
      }
      const fromName = accounts.find((a) => a.id === effFrom)?.name ?? "";
      const toName = accounts.find((a) => a.id === effTo)?.name ?? "";
      try {
        await transfer.mutateAsync({
          from: effFrom,
          to: effTo,
          amount: value,
          date,
          description: description.trim() || `Transferência ${fromName} → ${toName}`,
        });
        toast.success("Transferência registada.");
        onClose();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Não foi possível transferir.");
      }
      return;
    }

    if (!Number.isFinite(value) || value <= 0) {
      toast.error("Indique um valor válido.");
      return;
    }
    try {
      setUploading(true);
      const image_path = file ? await uploadReceipt(file) : (tx?.image_path ?? null);
      await save.mutateAsync({
        id: tx?.id,
        type,
        account_id: accountId === NONE ? null : accountId,
        confirmed: true,
        image_path,
        description: description.trim() || (type === "expense" ? "Despesa" : "Entrada"),
        amount: value,
        tx_date: date,
        category_id: categoryId === NONE ? null : categoryId,
        method: null,
        notes: notes.trim() || null,
      });
      toast.success(tx ? "Operação actualizada." : "Operação registada.");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível guardar.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <>
      <Drawer
        open={state.open}
        onOpenChange={(o) => !o && onClose()}
        shouldScaleBackground={false}
        repositionInputs={false}
      >
        <DrawerContent
          onOpenAutoFocus={(e) => e.preventDefault()}
          style={sheetViewport.style}
          className={cn(
            "melfy-sheet-surface mx-auto !mt-0 flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden px-5 pt-0 backdrop-blur-2xl [&>div:first-child]:mt-2.5 [&>div:first-child]:h-1 [&>div:first-child]:w-10 [&>div:first-child]:shrink-0 [&>div:first-child]:bg-white/15",
            sheetViewport.keyboardOpen
              ? "pb-3"
              : "pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]",
          )}
        >
          <DrawerHeader className="flex shrink-0 flex-row items-center justify-between gap-3 px-0 pb-2.5 pt-2.5 text-left">
            <div>
              <DrawerTitle className="text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
                {tx
                  ? "Editar operação"
                  : type === "transfer"
                    ? "Transferir entre contas"
                    : "Registar operação"}
              </DrawerTitle>
              <DrawerDescription className="sr-only">
                Escolha despesa, entrada ou transferência e preencha os dados da operação.
              </DrawerDescription>
            </div>
            <DrawerClose asChild>
              <button
                type="button"
                aria-label="Fechar formulário"
                className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-[var(--border-hairline)] bg-white/10 text-[var(--text-secondary)] transition-colors hover:bg-white/15 hover:text-[var(--text-primary)]"
              >
                <X className="size-4" />
              </button>
            </DrawerClose>
          </DrawerHeader>

          <div
            className={cn(
              "melfy-segmented !grid w-full shrink-0",
              isEditing ? "grid-cols-2" : "grid-cols-3",
            )}
            role="tablist"
            aria-label="Tipo de operação"
          >
            <button
              type="button"
              role="tab"
              aria-selected={type === "expense"}
              data-active={type === "expense" ? "true" : undefined}
              onClick={() => switchType("expense")}
              className="melfy-segmented-btn cursor-pointer !px-2 text-center text-xs sm:text-[13px]"
            >
              Despesa
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={type === "income"}
              data-active={type === "income" ? "true" : undefined}
              onClick={() => switchType("income")}
              className="melfy-segmented-btn cursor-pointer !px-2 text-center text-xs sm:text-[13px]"
            >
              Entrada
            </button>
            {!isEditing && (
              <button
                type="button"
                role="tab"
                aria-selected={type === "transfer"}
                data-active={type === "transfer" ? "true" : undefined}
                onClick={() => switchType("transfer")}
                className="melfy-segmented-btn cursor-pointer !px-2 text-center text-xs sm:text-[13px]"
              >
                Transferência
              </button>
            )}
          </div>

          <form
            onSubmit={submit}
            onFocusCapture={handleFormFocusCapture}
            className="mt-3 min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain pb-1"
          >
            {type === "transfer" ? (
              !can("transfers") ? (
                <div className="space-y-3 rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--surface-control)] p-4 text-center">
                  <p className="text-sm font-semibold text-foreground">
                    Transferências entre contas
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Movimente saldos entre carteiras, bancos e cartões sem contar como entrada nem
                    como despesa. Disponível no plano Avançado.
                  </p>
                  <UpgradeButton size="sm" variant="outline">
                    Ver plano Avançado
                  </UpgradeButton>
                </div>
              ) : transferAccounts.length < 2 ? (
                <div className="space-y-3 rounded-2xl border border-dashed border-[var(--border-hairline)] bg-[var(--surface-control)] p-4 text-center">
                  <p className="text-sm font-semibold text-foreground">
                    Precisa de pelo menos 2 contas
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Adicione mais uma conta bancária ou carteira móvel para transferir saldo entre
                    elas.
                  </p>
                  <Button asChild size="sm" variant="outline" className="rounded-xl">
                    <Link to="/contas" onClick={onClose}>
                      Gerir contas e cartões
                    </Link>
                  </Button>
                </div>
              ) : (
                <>
                  <div className="space-y-2.5">
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="tx-transfer-from"
                        className="text-xs font-semibold text-foreground/90"
                      >
                        De (origem)
                      </Label>
                      <div className="relative">
                        <select
                          id="tx-transfer-from"
                          value={resolvedFromId}
                          onChange={(e) => handleFromChange(e.target.value)}
                          className="melfy-select !rounded-2xl"
                        >
                          {transferAccounts.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name} ({fmtMoney(balances.get(a.id) ?? 0, hidden)})
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      </div>
                    </div>

                    <div className="flex items-center justify-center">
                      <button
                        type="button"
                        onClick={() => {
                          setFromAccountId(resolvedToId);
                          setToAccountId(resolvedFromId);
                        }}
                        aria-label="Trocar conta de origem e destino"
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface-control)] px-3 text-[11px] font-semibold text-muted-foreground transition-colors hover:text-foreground"
                      >
                        <ArrowLeftRight className="size-3.5" /> Trocar contas
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="tx-transfer-to"
                        className="text-xs font-semibold text-foreground/90"
                      >
                        Para (destino)
                      </Label>
                      <div className="relative">
                        <select
                          id="tx-transfer-to"
                          value={resolvedToId}
                          onChange={(e) => handleToChange(e.target.value)}
                          className="melfy-select !rounded-2xl"
                        >
                          {transferAccounts.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name} ({fmtMoney(balances.get(a.id) ?? 0, hidden)})
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                      </div>
                    </div>
                  </div>

                  <div className="grid w-full grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-end gap-3">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex min-h-5 items-center justify-between gap-1">
                        <Label
                          htmlFor="tx-transfer-amount"
                          className="text-xs font-semibold text-foreground/90"
                        >
                          Valor (MZN)
                        </Label>
                      </div>
                      <input
                        id="tx-transfer-amount"
                        inputMode="decimal"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="500"
                        className="melfy-input melfy-amount !rounded-2xl font-bold"
                      />
                    </div>

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex min-h-5 items-center justify-between gap-1">
                        <Label
                          htmlFor="tx-transfer-date"
                          className="text-xs font-semibold text-foreground/90"
                        >
                          Data
                        </Label>
                      </div>
                      <input
                        id="tx-transfer-date"
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="melfy-input !rounded-2xl"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="tx-transfer-description"
                      className="text-xs font-semibold text-foreground/90"
                    >
                      Descrição (opcional)
                    </Label>
                    <input
                      id="tx-transfer-description"
                      value={description}
                      maxLength={120}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Ex: Reforço M-Pesa, Levantamento..."
                      className="melfy-input !rounded-2xl"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Não conta como entrada nem como despesa nos relatórios.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={transfer.isPending}
                    className="melfy-sheet-cta cursor-pointer"
                  >
                    {transfer.isPending ? "A transferir…" : "Registar transferência"}
                  </button>
                </>
              )
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label
                    htmlFor="tx-description"
                    className="text-xs font-semibold text-foreground/90"
                  >
                    Descrição
                  </Label>
                  <input
                    id="tx-description"
                    value={description}
                    maxLength={120}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={
                      type === "expense"
                        ? "Ex: Supermercado, Baza, Recarga..."
                        : "Ex: Salário, Venda, Freelance..."
                    }
                    className="melfy-input !rounded-2xl"
                  />
                </div>

                <div className="grid w-full grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-end gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex min-h-5 items-center justify-between gap-1">
                      <Label
                        htmlFor="tx-amount"
                        className="text-xs font-semibold text-foreground/90"
                      >
                        Valor (MZN)
                      </Label>
                    </div>
                    <input
                      id="tx-amount"
                      inputMode="decimal"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="250"
                      className="melfy-input melfy-amount !rounded-2xl font-bold"
                    />
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <div className="flex min-h-5 items-center justify-between gap-1">
                      <Label
                        htmlFor="tx-category"
                        className="text-xs font-semibold text-foreground/90"
                      >
                        Categoria
                      </Label>
                      <button
                        type="button"
                        onClick={() => {
                          setNewCategoryName("");
                          setCategoryDialogOpen(true);
                        }}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-0.5 text-[11px] font-semibold text-primary hover:underline"
                      >
                        <Plus className="size-3" /> Nova
                      </button>
                    </div>
                    <div className="relative">
                      <select
                        id="tx-category"
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                        className="melfy-select !rounded-2xl"
                      >
                        <option value={NONE}>Sem categoria</option>
                        {options.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="tx-account" className="text-xs font-semibold text-foreground/90">
                    Conta
                  </Label>
                  <div className="relative">
                    <select
                      id="tx-account"
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      className="melfy-select !rounded-2xl"
                    >
                      <option value={NONE}>
                        {realAccounts.length === 0 ? "Sem conta criada" : "Não indicar conta"}
                      </option>
                      {realAccounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {accountLabel(a.id)} ({fmtMoney(balances.get(a.id) ?? 0, hidden)})
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => setShowExtras((v) => !v)}
                    className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    <ChevronDown
                      className={`size-3.5 transition-transform ${showExtras ? "rotate-180" : ""}`}
                    />
                    <span>
                      Data ({date}) e comprovativo {showExtras ? "· ocultar" : "· opcional"}
                    </span>
                  </button>

                  {showExtras && (
                    <div className="mt-2.5 space-y-2.5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] p-3">
                      <div className="space-y-1">
                        <Label htmlFor="tx-date" className="text-xs font-semibold">
                          Data
                        </Label>
                        <input
                          id="tx-date"
                          type="date"
                          value={date}
                          onChange={(e) => setDate(e.target.value)}
                          className="melfy-input !rounded-xl"
                        />
                      </div>
                      <PhotoPicker file={file} onFile={setFile} existing={tx?.image_path} />
                      <div className="space-y-1">
                        <Label htmlFor="tx-notes" className="text-xs font-semibold">
                          Observação
                        </Label>
                        <Textarea
                          id="tx-notes"
                          className="min-h-10 resize-none border-[var(--border-hairline)] bg-background/40"
                          value={notes}
                          maxLength={500}
                          rows={2}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Detalhes adicionais…"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={save.isPending || uploading}
                  className="melfy-sheet-cta cursor-pointer"
                >
                  {uploading ? "A guardar…" : tx ? "Guardar alterações" : "Registar operação"}
                </button>
              </>
            )}
          </form>
        </DrawerContent>
      </Drawer>

      <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              Nova categoria de {categoryKind === "expense" ? "despesa" : "entrada"}
            </DialogTitle>
            <DialogDescription>
              A categoria ficará disponível nesta operação e na página Categorias.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              const name = newCategoryName.trim();
              if (!name) return;
              if (
                categories.some(
                  (category) =>
                    category.kind === categoryKind &&
                    category.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase(),
                )
              ) {
                toast.error("Já existe uma categoria com esse nome.");
                return;
              }
              try {
                const createdCategoryId = await saveCategory.mutateAsync({
                  name,
                  kind: categoryKind,
                });
                setCategoryId(createdCategoryId);
                toast.success("Categoria criada e selecionada.");
                setCategoryDialogOpen(false);
              } catch (err) {
                toast.error(
                  err instanceof Error ? err.message : "Não foi possível criar a categoria.",
                );
              }
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="quick-category-name">Nome da categoria</Label>
              <Input
                id="quick-category-name"
                maxLength={60}
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder={categoryKind === "expense" ? "Ex.: Saúde" : "Ex.: Comissão"}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setCategoryDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={!newCategoryName.trim() || saveCategory.isPending}>
                {saveCategory.isPending ? "A guardar…" : "Guardar categoria"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

function PhotoPicker({
  file,
  onFile,
  existing,
}: {
  file: File | null;
  onFile: (f: File | null) => void;
  existing?: string | null | undefined;
}) {
  const { can } = usePlan();
  if (!can("photos")) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
        <span>Fotos de comprovativos: actualize para o plano Avançado.</span>
        <UpgradeButton size="sm" variant="outline">
          Upgrade
        </UpgradeButton>
      </div>
    );
  }
  return (
    <div className="space-y-1.5">
      <Label htmlFor="photo" className="flex items-center gap-2 text-xs font-semibold">
        <Camera className="size-4" /> Foto do comprovativo ou da compra
      </Label>
      <Input
        id="photo"
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => onFile(e.target.files?.[0] ?? null)}
      />
      {!file && existing && (
        <p className="text-xs text-muted-foreground">
          Já tem uma foto anexada. Escolha outra para substituir.
        </p>
      )}
    </div>
  );
}
