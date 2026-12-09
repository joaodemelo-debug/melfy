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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { emojiFor } from "@/lib/emoji";
import { Switch } from "@/components/ui/switch";
import { Camera, Plus } from "lucide-react";
import { todayISO, num } from "@/lib/format";
import {
  useCategories,
  useSaveTransaction,
  useSaveCategory,
  useAccounts,
  usePlan,
  uploadReceipt,
  ACCOUNT_TYPES,
  type Transaction,
} from "@/lib/data";

type TxType = "income" | "expense";

type Ctx = {
  openTransaction: (type: TxType, tx?: Transaction) => void;
};

const MovementsContext = createContext<Ctx | null>(null);

export function useMovements(): Ctx {
  const ctx = useContext(MovementsContext);
  if (!ctx) throw new Error("useMovements deve ser usado dentro de MovementsProvider");
  return ctx;
}

export function MovementsProvider({ children }: { children: ReactNode }) {
  const [txState, setTxState] = useState<{ open: boolean; type: TxType; tx?: Transaction | undefined }>({
    open: false,
    type: "expense",
  });

  const value = useMemo<Ctx>(
    () => ({
      openTransaction: (type, tx) => setTxState({ open: true, type, tx }),
    }),
    [],
  );

  return (
    <MovementsContext.Provider value={value}>
      {children}
      <TransactionDialog
        key={`tx-${txState.tx?.id ?? txState.type}-${String(txState.open)}`}
        state={txState}
        onClose={() => setTxState((s) => ({ ...s, open: false }))}
      />
    </MovementsContext.Provider>
  );
}

const NONE = "__none__";

function TransactionDialog({
  state,
  onClose,
}: {
  state: { open: boolean; type: TxType; tx?: Transaction | undefined };
  onClose: () => void;
}) {
  const { data: categories = [] } = useCategories();
  const save = useSaveTransaction();
  const saveCategory = useSaveCategory();
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const tx = state.tx;
  const type = tx?.type === "income" || tx?.type === "expense" ? (tx.type as TxType) : state.type;

  const [amount, setAmount] = useState(tx ? String(num(tx.amount)) : "");
  const [description, setDescription] = useState(tx?.description ?? "");
  const [date, setDate] = useState(tx?.tx_date ?? todayISO());
  const [categoryId, setCategoryId] = useState(tx?.category_id ?? NONE);
  const [notes, setNotes] = useState(tx?.notes ?? "");
  const [accountId, setAccountId] = useState(tx?.account_id ?? NONE);
  const [confirmed, setConfirmed] = useState(tx?.confirmed ?? true);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const catLabel = categories.find((c) => c.id === categoryId)?.name;

  const options = categories.filter((c) => c.kind === type);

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
        confirmed: type === "expense" ? true : confirmed,
        image_path,
        description: description.trim() || (type === "expense" ? "Despesa" : "Receita"),
        amount: value,
        tx_date: date,
        category_id: categoryId === NONE ? null : categoryId,
        method: null,
        notes: notes.trim() || null,
      });
      toast.success(tx ? "Movimentação actualizada." : "Movimentação registada.");
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível guardar.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <>
    <Dialog open={state.open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="transaction-form-dialog w-[calc(100%-1rem)] max-h-[calc(100dvh-1rem)] overflow-hidden p-4 sm:max-w-lg sm:p-6">
        <DialogHeader>
          <DialogTitle>
            {tx ? "Editar" : "Nova"} {type === "expense" ? "despesa" : "receita"}
          </DialogTitle>
          <DialogDescription>
            Valor e categoria são o essencial. O resto é opcional.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid grid-cols-2 items-start gap-x-3 gap-y-2.5">
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="amount">Valor (MT)</Label>
            <Input
              id="amount"
              inputMode="decimal"
              autoFocus
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className="tnum h-11 text-xl font-semibold"
            />
          </div>
          <div className="col-span-2 min-w-0 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label>Categoria</Label>
              <Button type="button" size="sm" variant="ghost" className="h-8 shrink-0 gap-1 px-2 text-xs text-primary" onClick={() => { setNewCategoryName(""); setCategoryDialogOpen(true); }}>
                <Plus className="size-3.5" /> Nova
              </Button>
            </div>
            <Select value={categoryId} onValueChange={setCategoryId}>
              <SelectTrigger>
                <SelectValue placeholder="Escolher categoria" />
              </SelectTrigger>
              <SelectContent className="!border-gray-200 !bg-white !text-gray-900">
                <SelectItem value={NONE}>Sem categoria</SelectItem>
                {options.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="min-w-0 space-y-1">
            <Label htmlFor="date">Data</Label>
            <Input id="date" className="h-11 min-w-0" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="col-span-2 min-w-0 space-y-1">
            <Label htmlFor="description">Descrição</Label>
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-lg" aria-hidden>
                {emojiFor(description, catLabel, type)}
              </span>
              <Input id="description" className="h-11 min-w-0" value={description} maxLength={120} onChange={(e) => setDescription(e.target.value)} placeholder={type === "expense" ? "Ex.: Hambúrguer" : "Ex.: Salário"} />
            </div>
          </div>
          <div className="col-span-2"><AccountSelect value={accountId} onChange={setAccountId} /></div>
          {type === "income" && (
            <div className="col-span-2 flex items-center justify-between rounded-lg border px-3 py-2">
              <div>
                <p className="text-sm font-medium">Dinheiro recebido</p>
                <p className="text-xs text-muted-foreground">Desligue se ainda estiver por receber.</p>
              </div>
              <Switch checked={confirmed} onCheckedChange={setConfirmed} />
            </div>
          )}
          <div className="col-span-2 min-w-0 space-y-1"><PhotoPicker file={file} onFile={setFile} existing={tx?.image_path} /></div>
          <div className="col-span-2 min-w-0 space-y-1">
            <Label htmlFor="notes">Observação</Label>
            <Textarea id="notes" className="min-h-9 resize-none" value={notes} maxLength={500} rows={1} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <DialogFooter className="col-span-2 flex-row gap-2 [&>button]:flex-1">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={save.isPending || uploading}>
              {uploading ? "A enviar…" : "Guardar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Nova categoria de {type === "expense" ? "despesa" : "receita"}</DialogTitle>
          <DialogDescription>
            A categoria ficará disponível nesta movimentação e na página Categorias.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const name = newCategoryName.trim();
            if (!name) return;
            if (categories.some((category) => category.kind === type && category.name.trim().toLocaleLowerCase() === name.toLocaleLowerCase())) {
              toast.error("Já existe uma categoria com esse nome.");
              return;
            }
            try {
              const createdCategoryId = await saveCategory.mutateAsync({ name, kind: type });
              setCategoryId(createdCategoryId);
              toast.success("Categoria criada e selecionada.");
              setCategoryDialogOpen(false);
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Não foi possível criar a categoria.");
            }
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="quick-category-name">Nome da categoria</Label>
            <Input id="quick-category-name" autoFocus maxLength={60} value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} placeholder={type === "expense" ? "Ex.: Saúde" : "Ex.: Comissão"} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setCategoryDialogOpen(false)}>Cancelar</Button>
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

function AccountSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { data: accounts = [] } = useAccounts();
  if (accounts.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <Label>Conta / carteira</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger>
          <SelectValue placeholder="Escolher conta" />
        </SelectTrigger>
        <SelectContent className="!border-gray-200 !bg-white !text-gray-900">
          <SelectItem value={NONE}>Não indicar</SelectItem>
          {accounts.map((a) => (
            <SelectItem key={a.id} value={a.id}>
              {ACCOUNT_TYPES[a.type]?.emoji ?? "👛"} {a.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function PhotoPicker({ file, onFile, existing }: { file: File | null; onFile: (f: File | null) => void; existing?: string | null | undefined }) {
  const { can } = usePlan();
  if (!can("photos")) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
        <span>🔒 Fotos de comprovativos: actualize para o plano Pessoal Avançado.</span>
        <UpgradeButton size="sm" variant="outline">Upgrade</UpgradeButton>
      </div>
    );
  }
  return (
    <div className="space-y-1.5">
      <Label htmlFor="photo" className="flex items-center gap-2">
        <Camera className="size-4" /> Foto do comprovativo ou da compra
      </Label>
      <Input id="photo" type="file" accept="image/*" capture="environment" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
      {!file && existing && <p className="text-xs text-muted-foreground">Já tem uma foto anexada. Escolha outra para substituir.</p>}
    </div>
  );
}
