import { UpgradeButton } from "@/components/upgrade-notice";
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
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
import { Camera, ChevronDown, Plus, X } from "lucide-react";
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
  uploadReceipt,
  type Transaction,
} from "@/lib/data";

type TxType = "income" | "expense";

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
  const hidden = usePrivacy();
  const save = useSaveTransaction();
  const saveCategory = useSaveCategory();
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const tx = state.tx;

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
  const [notes, setNotes] = useState(tx?.notes ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [showExtras, setShowExtras] = useState(Boolean(tx?.notes || tx?.image_path));
  const [uploading, setUploading] = useState(false);

  const options = categories.filter((c) => c.kind === type);

  function switchType(nextType: TxType) {
    if (nextType === type) return;
    setType(nextType);
    const currentCat = categories.find((c) => c.id === categoryId);
    if (currentCat && currentCat.kind !== nextType) {
      setCategoryId(NONE);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const value = Number(amount.replace(",", "."));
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
      <Drawer open={state.open} onOpenChange={(o) => !o && onClose()} shouldScaleBackground={false}>
        <DrawerContent
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="melfy-sheet-surface mx-auto max-h-[90dvh] w-full max-w-md px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] pt-0 backdrop-blur-2xl [&>div:first-child]:mt-2.5 [&>div:first-child]:h-1 [&>div:first-child]:w-10 [&>div:first-child]:bg-white/15"
        >
          <DrawerHeader className="flex flex-row items-center justify-between gap-3 px-0 pb-3 pt-3 text-left">
            <div>
              <DrawerTitle className="text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
                {tx ? "Editar operação" : "Registar operação"}
              </DrawerTitle>
              <DrawerDescription className="sr-only">
                Escolha despesa ou entrada e preencha valor, descrição, categoria e conta.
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

          <form onSubmit={submit} className="space-y-3.5 overflow-y-auto pb-1">
            <div
              className="melfy-segmented grid w-full grid-cols-2"
              role="tablist"
              aria-label="Tipo de operação"
            >
              <button
                type="button"
                role="tab"
                aria-selected={type === "expense"}
                data-active={type === "expense" ? "true" : undefined}
                onClick={() => switchType("expense")}
                className="melfy-segmented-btn cursor-pointer text-center"
              >
                Despesa
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={type === "income"}
                data-active={type === "income" ? "true" : undefined}
                onClick={() => switchType("income")}
                className="melfy-segmented-btn cursor-pointer text-center"
              >
                Entrada
              </button>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tx-description" className="text-xs font-semibold text-foreground/90">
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

            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="tx-amount" className="text-xs font-semibold text-foreground/90">
                  Valor (MZN)
                </Label>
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
                <div className="flex items-center justify-between gap-1">
                  <Label htmlFor="tx-category" className="text-xs font-semibold text-foreground/90">
                    Categoria
                  </Label>
                  <button
                    type="button"
                    onClick={() => {
                      setNewCategoryName("");
                      setCategoryDialogOpen(true);
                    }}
                    className="inline-flex cursor-pointer items-center gap-0.5 text-[11px] font-semibold text-primary hover:underline"
                  >
                    <Plus className="size-3" /> Nova
                  </button>
                </div>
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
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tx-account" className="text-xs font-semibold text-foreground/90">
                Conta
              </Label>
              <select
                id="tx-account"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="melfy-select !rounded-2xl"
              >
                <option value={NONE}>
                  {accounts.length === 0 ? "Sem conta criada" : "Não indicar conta"}
                </option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({fmtMoney(balances.get(a.id) ?? 0, hidden)})
                  </option>
                ))}
              </select>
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
          </form>
        </DrawerContent>
      </Drawer>

      <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              Nova categoria de {type === "expense" ? "despesa" : "entrada"}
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
                    category.kind === type &&
                    category.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase(),
                )
              ) {
                toast.error("Já existe uma categoria com esse nome.");
                return;
              }
              try {
                const createdCategoryId = await saveCategory.mutateAsync({ name, kind: type });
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
                placeholder={type === "expense" ? "Ex.: Saúde" : "Ex.: Comissão"}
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
