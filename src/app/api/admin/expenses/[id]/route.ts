import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { updateExpense, deleteExpense } from '@/lib/expenses';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const { id } = await params;

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const patch: Record<string, unknown> = {};
    const strOrNull = ['category', 'supplier', 'payment_method', 'invoice_number', 'notes', 'receipt_url'];
    for (const k of strOrNull) {
      if (!(k in body)) continue;
      const v = body[k];
      if (v !== null && (typeof v !== 'string' || v.length > 2000)) return NextResponse.json({ error: `Valor inválido en ${k}.` }, { status: 400 });
      patch[k] = v;
    }
    if ('description' in body) {
      if (typeof body.description !== 'string' || !body.description.trim() || body.description.length > 500) return NextResponse.json({ error: 'Descripción inválida.' }, { status: 400 });
      patch.description = body.description;
    }
    if ('amount' in body) {
      if (typeof body.amount !== 'number' || !Number.isFinite(body.amount) || body.amount <= 0) return NextResponse.json({ error: 'Monto inválido.' }, { status: 400 });
      patch.amount = body.amount;
    }
    if ('expense_date' in body) {
      if (typeof body.expense_date !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(body.expense_date)) return NextResponse.json({ error: 'Fecha inválida.' }, { status: 400 });
      patch.expense_date = body.expense_date;
    }
    if ('currency' in body) {
      if (typeof body.currency !== 'string' || !/^[A-Z]{3}$/.test(body.currency)) return NextResponse.json({ error: 'Moneda inválida.' }, { status: 400 });
      patch.currency = body.currency;
    }
    if ('tags' in body) {
      if (!Array.isArray(body.tags) || body.tags.some(t => typeof t !== 'string')) return NextResponse.json({ error: 'Tags inválidos.' }, { status: 400 });
      patch.tags = body.tags;
    }
    if (Object.keys(patch).length === 0) return NextResponse.json({ error: 'Nada para actualizar.' }, { status: 400 });
    const { data, error } = await updateExpense(id, patch);
    if (error) {
      console.error('update expense error', error);
      return NextResponse.json({ error: 'No pudimos actualizar el gasto.' }, { status: 500 });
    }
    return NextResponse.json({ expense: data });
  } catch (err) {
    console.error('update expense error', err);
    return NextResponse.json({ error: 'Ocurrió un error inesperado.' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  const { id } = await params;

  const { error } = await deleteExpense(id);
  if (error) {
    return NextResponse.json({ error: 'No pudimos eliminar el gasto.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
