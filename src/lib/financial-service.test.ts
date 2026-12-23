import { describe, expect, it } from "vitest";
import {
  AccountType,
  TransactionType,
  computeFinancialSnapshot,
  isActiveRecord,
  type DomainAccountLike,
  type DomainTransactionLike,
} from "./financial-domain";
import {
  createTransferUseCase,
  deleteAccountUseCase,
  deleteTransactionUseCase,
  saveAccountUseCase,
  saveTransactionUseCase,
  type FinancialClient,
} from "./financial-service";

type Row = Record<string, unknown>;

function createMemoryClient(seed: { userId: string; accounts?: Row[]; transactions?: Row[] }) {
  const db: Record<string, Row[]> = {
    accounts: (seed.accounts ?? []).map((r) => ({ ...r })),
    transactions: (seed.transactions ?? []).map((r) => ({ ...r })),
  };

  const makeQuery = (table: string) => {
    let op: "select" | "insert" | "update" | "delete" = "select";
    let payload: Row | Row[] | null = null;
    const filters: Array<(r: Row) => boolean> = [];
    let isSingle = false;

    const execute = () => {
      const list = db[table] ?? [];
      const matches = (r: Row) => filters.every((fn) => fn(r));

      if (op === "insert") {
        const items = (Array.isArray(payload) ? payload : [payload ?? {}]).map((item) => ({
          id: `id-${Math.random().toString(36).slice(2, 10)}`,
          deleted_at: null,
          confirmed: true,
          ...item,
        }));
        list.push(...items);
        db[table] = list;
        return { data: isSingle ? (items[0] ?? null) : items, error: null };
      }

      if (op === "update") {
        const updated: Row[] = [];
        for (const r of list) {
          if (matches(r)) {
            Object.assign(r, payload);
            updated.push(r);
          }
        }
        return { data: isSingle ? (updated[0] ?? null) : updated, error: null };
      }

      if (op === "delete") {
        const kept: Row[] = [];
        const removed: Row[] = [];
        for (const r of list) {
          if (matches(r)) removed.push(r);
          else kept.push(r);
        }
        db[table] = kept;
        return { data: isSingle ? (removed[0] ?? null) : removed, error: null };
      }

      const rows = list.filter(matches).map((r) => ({ ...r }));
      return { data: isSingle ? (rows[0] ?? null) : rows, error: null };
    };

    const q = {
      select: () => q,
      insert: (v: Row | Row[]) => {
        op = "insert";
        payload = v;
        return q;
      },
      update: (v: Row) => {
        op = "update";
        payload = v;
        return q;
      },
      delete: () => {
        op = "delete";
        return q;
      },
      eq: (col: string, val: unknown) => {
        filters.push((r) => r[col] === val);
        return q;
      },
      is: (col: string, val: unknown) => {
        filters.push((r) => (val === null ? r[col] == null : r[col] === val));
        return q;
      },
      single: () => {
        isSingle = true;
        return Promise.resolve(execute());
      },
      maybeSingle: () => {
        isSingle = true;
        return Promise.resolve(execute());
      },
      then: <T1, T2>(
        onFulfilled?: ((v: { data: unknown; error: null }) => T1 | PromiseLike<T1>) | null,
        onRejected?: ((r: unknown) => T2 | PromiseLike<T2>) | null,
      ) => Promise.resolve(execute()).then(onFulfilled, onRejected),
    };
    return q;
  };

  const client: FinancialClient = {
    from: (table) => makeQuery(table),
    rpc: async (fn, args) => {
      if (fn === "create_transfer_atomic") {
        const fromId = String(args?.["_from_account_id"]);
        const toId = String(args?.["_to_account_id"]);
        const amount = Number(args?.["_amount"]);
        if (fromId === toId) {
          return { data: null, error: { message: "Escolha duas contas diferentes." } };
        }
        const group = `grp-${Math.random().toString(36).slice(2, 10)}`;
        db["transactions"]!.push(
          {
            id: `tx-out-${group}`,
            user_id: seed.userId,
            type: "transfer_out",
            account_id: fromId,
            amount,
            tx_date: args?.["_tx_date"],
            transfer_group: group,
            confirmed: true,
            deleted_at: null,
          },
          {
            id: `tx-in-${group}`,
            user_id: seed.userId,
            type: "transfer_in",
            account_id: toId,
            amount,
            tx_date: args?.["_tx_date"],
            transfer_group: group,
            confirmed: true,
            deleted_at: null,
          },
        );
        return { data: group, error: null };
      }
      if (fn === "soft_delete_transaction") {
        const txId = String(args?.["_transaction_id"]);
        const txs = db["transactions"]!;
        const target = txs.find(
          (t) => t["id"] === txId && t["user_id"] === seed.userId && !t["deleted_at"],
        );
        if (!target) return { data: null, error: { message: "Movimentação não encontrada." } };
        const deletedIds: string[] = [];
        const group = target["transfer_group"];
        const deletedAt = new Date().toISOString();
        for (const row of txs) {
          if (row["user_id"] !== seed.userId || row["deleted_at"]) continue;
          if ((group && row["transfer_group"] === group) || (!group && row["id"] === txId)) {
            row["deleted_at"] = deletedAt;
            deletedIds.push(String(row["id"]));
          }
        }
        return { data: deletedIds, error: null };
      }
      if (fn === "soft_delete_account") {
        const accId = String(args?.["_account_id"]);
        const accs = db["accounts"]!;
        const hasLinked = accs.some(
          (a) =>
            a["user_id"] === seed.userId && !a["deleted_at"] && a["linked_account_id"] === accId,
        );
        if (hasLinked) {
          return {
            data: null,
            error: {
              message:
                "Existem cartões de débito vinculados a esta conta. Desvincule ou elimine-os primeiro.",
            },
          };
        }
        const target = accs.find(
          (a) => a["id"] === accId && a["user_id"] === seed.userId && !a["deleted_at"],
        );
        if (target) target["deleted_at"] = new Date().toISOString();
        return { data: accId, error: null };
      }
      return { data: null, error: { message: "RPC desconhecida" } };
    },
  };

  return { client, db };
}

describe("financial-service use cases & regression checks", () => {
  const userId = "user-1";

  it("forces initial_balance to 0 when saving debit or credit cards and rejects invalid mobile wallet type", async () => {
    const { client, db } = createMemoryClient({
      userId,
      accounts: [
        {
          id: "acc-bci",
          user_id: userId,
          name: "BCI",
          type: "corrente",
          account_kind: AccountType.CHECKING,
          account_icon: "bank",
          initial_balance: 20000,
          deleted_at: null,
        },
      ],
    });

    await expect(
      saveAccountUseCase(
        client,
        userId,
        {
          name: "M-Pesa Errado",
          institution: "mpesa",
          accountType: AccountType.CHECKING,
          initialBalance: 5000,
          isSavings: false,
        },
        db["accounts"] as unknown as DomainAccountLike[],
      ),
    ).rejects.toThrow(/não é válido/i);

    await saveAccountUseCase(
      client,
      userId,
      {
        name: "Débito BCI",
        institution: "bci",
        accountType: AccountType.DEBIT_CARD,
        initialBalance: 20000,
        isSavings: false,
        linkedAccountId: "acc-bci",
      },
      db["accounts"] as unknown as DomainAccountLike[],
    );

    const savedDebit = db["accounts"]!.find((a) => a["name"] === "Débito BCI");
    expect(savedDebit?.["initial_balance"]).toBe(0);
    expect(savedDebit?.["linked_account_id"]).toBe("acc-bci");

    await expect(
      deleteAccountUseCase(
        client,
        userId,
        "acc-bci",
        db["accounts"] as unknown as DomainAccountLike[],
      ),
    ).rejects.toThrow(/cartões de débito vinculados/i);
  });

  it("regression: deleted 100.000 transaction is soft-deleted, balance reverts, and it does not reappear after reload", async () => {
    const { client, db } = createMemoryClient({
      userId,
      accounts: [
        {
          id: "acc-bci",
          user_id: userId,
          name: "BCI",
          type: "corrente",
          account_kind: AccountType.CHECKING,
          account_icon: "bank",
          initial_balance: 15000,
          deleted_at: null,
        },
      ],
      transactions: [
        {
          id: "tx-100k",
          user_id: userId,
          type: "income",
          description: "Entrada antiga 100k",
          amount: 100000,
          tx_date: "2026-12-01",
          account_id: "acc-bci",
          confirmed: true,
          deleted_at: null,
        },
      ],
    });

    const beforeReload = computeFinancialSnapshot(
      db["accounts"] as unknown as DomainAccountLike[],
      db["transactions"] as unknown as DomainTransactionLike[],
    );
    expect(beforeReload.totalAvailableBalance).toBe(115000);

    const deletedIds = await deleteTransactionUseCase(client, userId, "tx-100k");
    expect(deletedIds).toEqual(["tx-100k"]);

    // Simulate full page reload: clear all client memory/cache and re-query active rows (`deleted_at IS NULL`)
    const { data: reloadedRows } = await client
      .from("transactions")
      .select("*")
      .is("deleted_at", null);
    const activeAfterReload = ((reloadedRows as Row[]) ?? []).filter(isActiveRecord);

    expect(activeAfterReload.find((r) => r["id"] === "tx-100k")).toBeUndefined();

    const afterReload = computeFinancialSnapshot(
      db["accounts"] as unknown as DomainAccountLike[],
      activeAfterReload as unknown as DomainTransactionLike[],
    );
    expect(afterReload.totalAvailableBalance).toBe(15000);
  });

  it("reverts BOTH transfer legs atomically on delete", async () => {
    const { client, db } = createMemoryClient({
      userId,
      accounts: [
        {
          id: "acc-1",
          user_id: userId,
          name: "BCI",
          type: "corrente",
          account_kind: AccountType.CHECKING,
          account_icon: "bank",
          initial_balance: 10000,
          deleted_at: null,
        },
        {
          id: "acc-2",
          user_id: userId,
          name: "M-Pesa",
          type: "carteira_movel",
          account_kind: AccountType.MOBILE_WALLET,
          account_icon: "mobile",
          initial_balance: 2000,
          deleted_at: null,
        },
      ],
    });

    await createTransferUseCase(
      client,
      userId,
      { from: "acc-1", to: "acc-2", amount: 3000, date: "2026-12-10", description: "Reforço" },
      db["accounts"] as unknown as DomainAccountLike[],
    );

    const afterTransfer = computeFinancialSnapshot(
      db["accounts"] as unknown as DomainAccountLike[],
      db["transactions"] as unknown as DomainTransactionLike[],
    );
    expect(afterTransfer.accountBalances.get("acc-1")).toBe(7000);
    expect(afterTransfer.accountBalances.get("acc-2")).toBe(5000);
    expect(afterTransfer.totalAvailableBalance).toBe(12000);

    const legId = String(db["transactions"]![0]!["id"]);
    const deletedIds = await deleteTransactionUseCase(client, userId, legId);
    expect(deletedIds).toHaveLength(2);

    const afterDelete = computeFinancialSnapshot(
      db["accounts"] as unknown as DomainAccountLike[],
      db["transactions"] as unknown as DomainTransactionLike[],
    );
    expect(afterDelete.accountBalances.get("acc-1")).toBe(10000);
    expect(afterDelete.accountBalances.get("acc-2")).toBe(2000);
    expect(afterDelete.totalAvailableBalance).toBe(12000);
  });

  it("blocks incompatible category in saveTransactionUseCase", async () => {
    const { client, db } = createMemoryClient({
      userId,
      accounts: [
        {
          id: "acc-1",
          user_id: userId,
          name: "BCI",
          type: "corrente",
          account_kind: AccountType.CHECKING,
          account_icon: "bank",
          initial_balance: 5000,
          deleted_at: null,
        },
      ],
    });

    await expect(
      saveTransactionUseCase(
        client,
        userId,
        {
          type: TransactionType.EXPENSE,
          description: "Teste",
          amount: 100,
          tx_date: "2026-12-10",
          category_id: "cat-income",
          method: null,
          notes: null,
          account_id: "acc-1",
        },
        [{ id: "cat-income", kind: "income" }],
        db["accounts"] as unknown as DomainAccountLike[],
      ),
    ).rejects.toThrow(/categoria de entrada numa despesa/i);
  });
});
