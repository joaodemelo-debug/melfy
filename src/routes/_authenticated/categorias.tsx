import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowUpRight, Inbox, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/page-header";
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
import {
  useCategories,
  useDeleteRow,
  useRestoreNativeCategories,
  useSaveCategory,
  useTransactions,
  type Category,
} from "@/lib/data";
import { emojiFor } from "@/lib/emoji";
import { money, num } from "@/lib/format";
import { findMissingNativeCategories } from "@/lib/native-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/categorias")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Categorias — Melfy" },
      { name: "description", content: "Organize as suas receitas e despesas por categoria." },
      { property: "og:title", content: "Categorias — Melfy" },
      {
        property: "og:description",
        content: "Organize as suas receitas e despesas por categoria.",
      },
    ],
  }),
  component: CategoriesPage,
});

function CategoriesPage() {
  const { data: categories = [], isLoading } = useCategories();
  const { data: transactions = [] } = useTransactions();
  const save = useSaveCategory();
  const del = useDeleteRow("categories");
  const restore = useRestoreNativeCategories();

  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | undefined>();
  const [name, setName] = useState("");
  const [formKind, setFormKind] = useState<"expense" | "income">("expense");
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  const expenseCategories = categories.filter((c) => c.kind === "expense");
  const incomeCategories = categories.filter((c) => c.kind === "income");
  const list = kind === "expense" ? expenseCategories : incomeCategories;
  const missingNative = isLoading ? [] : findMissingNativeCategories(categories);

  function openNew() {
    setEditId(undefined);
    setName("");
    setFormKind(kind);
    setOpen(true);
  }

  async function handleRestore() {
    try {
      const added = await restore.mutateAsync();
      if (added > 0) {
        toast.success(
          added === 1
            ? "1 categoria padrão restaurada."
            : `${added} categorias padrão restauradas.`,
        );
      } else {
        toast.info("Todas as categorias padrão já estão disponíveis.");
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Não foi possível restaurar as categorias padrão.",
      );
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categorias"
        subtitle="Organize as suas receitas e despesas por categoria."
        action={
          <div className="flex flex-wrap items-center gap-2">
            {missingNative.length > 0 && (
              <Button
                variant="outline"
                disabled={restore.isPending}
                onClick={() => void handleRestore()}
                className="min-h-11 gap-2 rounded-xl px-4 font-bold whitespace-nowrap shrink-0"
              >
                <RotateCcw className="size-4" />
                {restore.isPending ? "A restaurar…" : `Restaurar padrão (${missingNative.length})`}
              </Button>
            )}
            <Button
              onClick={openNew}
              className="min-h-11 gap-2 rounded-xl px-5 font-bold whitespace-nowrap shrink-0"
            >
              <Plus className="size-4" /> Nova categoria
            </Button>
          </div>
        }
      />

      <div
        role="tablist"
        aria-label="Tipo de categoria"
        className="flex flex-wrap items-center gap-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={kind === "expense"}
          onClick={() => setKind("expense")}
          className={cn(
            "inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl px-5 text-sm font-bold whitespace-nowrap shrink-0 transition-all",
            kind === "expense"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "border border-[var(--border-hairline)] bg-[var(--surface-glass)] text-muted-foreground hover:text-foreground",
          )}
        >
          <ArrowDownLeft className="size-4" />
          <span>Despesas</span>
          <span
            className={cn(
              "text-xs tabular-nums",
              kind === "expense" ? "text-primary-foreground/80" : "text-muted-foreground",
            )}
          >
            ({expenseCategories.length})
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={kind === "income"}
          onClick={() => setKind("income")}
          className={cn(
            "inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl px-5 text-sm font-bold whitespace-nowrap shrink-0 transition-all",
            kind === "income"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "border border-[var(--border-hairline)] bg-[var(--surface-glass)] text-muted-foreground hover:text-foreground",
          )}
        >
          <ArrowUpRight className="size-4" />
          <span>Receitas</span>
          <span
            className={cn(
              "text-xs tabular-nums",
              kind === "income" ? "text-primary-foreground/80" : "text-muted-foreground",
            )}
          >
            ({incomeCategories.length})
          </span>
        </button>
      </div>

      {list.length === 0 ? (
        <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-hairline)] px-4 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] text-muted-foreground">
            <Inbox className="size-6" />
          </span>
          <h2 className="mt-4 text-base font-bold text-foreground">
            {kind === "expense" ? "Nenhuma categoria de despesa" : "Nenhuma categoria de receita"}
          </h2>
          <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
            {missingNative.length > 0
              ? "Restaure as categorias padrão da aplicação com um clique ou crie uma nova."
              : "Adicione a sua primeira categoria para classificar os movimentos."}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {missingNative.length > 0 && (
              <Button
                disabled={restore.isPending}
                onClick={() => void handleRestore()}
                className="gap-2 rounded-xl font-bold"
              >
                <RotateCcw className="size-4" />
                {restore.isPending ? "A restaurar…" : "Restaurar categorias padrão"}
              </Button>
            )}
            <Button
              variant={missingNative.length > 0 ? "outline" : "default"}
              onClick={openNew}
              className="gap-2 rounded-xl font-bold"
            >
              <Plus className="size-4" /> Nova categoria
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((c) => {
            const rows = transactions.filter((t) => t.category_id === c.id);
            const total = rows.reduce((s, t) => s + num(t.amount), 0);
            const categoryEmoji = emojiFor("", c.name, c.kind);
            return (
              <div
                key={c.id}
                className="melfy-glass-card flex items-start justify-between gap-3 transition-transform hover:-translate-y-0.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="grid size-11 shrink-0 place-items-center rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-control)] text-lg"
                    aria-hidden="true"
                  >
                    {categoryEmoji}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-bold text-foreground">{c.name}</p>
                    <p className="melfy-amount mt-1 text-xs text-muted-foreground">
                      {money(total)} · {rows.length}{" "}
                      {rows.length === 1 ? "movimento" : "movimentos"}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Editar ${c.name}`}
                    onClick={() => {
                      setEditId(c.id);
                      setName(c.name);
                      setFormKind(c.kind as "expense" | "income");
                      setOpen(true);
                    }}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={`Eliminar ${c.name}`}
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => {
                      if (rows.length > 0) {
                        toast.error("Esta categoria tem movimentações associadas.");
                        return;
                      }
                      setDeleteTarget(c);
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editId ? "Editar categoria" : "Nova categoria"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="cat-name">Nome</Label>
              <Input
                id="cat-name"
                value={name}
                maxLength={50}
                placeholder="Ex.: Supermercado, Salário"
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select
                value={formKind}
                onValueChange={(v) => setFormKind(v as "expense" | "income")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="expense">Despesa</SelectItem>
                  <SelectItem value="income">Receita</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={!name.trim() || save.isPending}
              onClick={async () => {
                await save.mutateAsync({ id: editId, name: name.trim(), kind: formKind });
                toast.success("Categoria guardada.");
                setKind(formKind);
                setOpen(false);
              }}
            >
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar categoria?</AlertDialogTitle>
            <AlertDialogDescription>
              A categoria &ldquo;{deleteTarget?.name}&rdquo; será removida da sua lista.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (!deleteTarget) return;
                await del.mutateAsync(deleteTarget.id);
                toast.success("Categoria eliminada.");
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
