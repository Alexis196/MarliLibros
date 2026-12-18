'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { AdminDeleteModal } from '@/components/admin/AdminDeleteModal';
import { useAdminAuthors, type AdminAuthor } from '@/contexts/AdminAuthorsContext';

const BRAND = '#345457';

// ─── Skeleton ─────────────────────────────────────────────────────────────────
function SkeletonRow() {
  return (
    <div className="flex items-center gap-4 px-4 py-3 border-t border-gray-100 first:border-0 animate-pulse">
      <div className="w-10 h-10 rounded-full bg-gray-200 shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="h-3 bg-gray-200 rounded w-40" />
        <div className="h-2.5 bg-gray-100 rounded w-24" />
      </div>
    </div>
  );
}

// ─── Author row ───────────────────────────────────────────────────────────────
function AuthorRow({ author, onFeaturedToggle, onDeleteRequest, updatingId }: {
  author: AdminAuthor;
  onFeaturedToggle: (id: string, val: boolean) => void;
  onDeleteRequest: (id: string) => void;
  updatingId: string | null;
}) {
  return (
    <div className="admin-list-row admin-author-row">
      <div className="admin-author-avatar">
        {author.photo_url
          ? <img src={author.photo_url} alt="" className="w-full h-full object-cover" />
          : <div className="w-full h-full flex items-center justify-center text-white text-sm font-bold" style={{ backgroundColor: BRAND }}>{author.name[0]}</div>
        }
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="admin-list-name">{author.name}</span>
          {author.featured && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded uppercase shrink-0" style={{ background: 'rgba(200,168,107,0.18)', color: '#9A7840' }}>★ Dest.</span>
          )}
        </div>
        {author.nationality && <p className="admin-list-meta">{author.nationality}</p>}
      </div>

      <div className="admin-row-actions">
        <Link href={`/admin/autores/${author.id}/editar`}
          className="admin-row-action" style={{ color: BRAND }}>Editar</Link>
        <button onClick={() => onFeaturedToggle(author.id, !author.featured)}
          disabled={updatingId === author.id}
          className="admin-row-action disabled:opacity-40"
          style={{ color: author.featured ? '#9A7840' : '#62736C' }}>
          {author.featured ? '★ Quitar dest.' : '☆ Destacar'}
        </button>
        <button onClick={() => onDeleteRequest(author.id)}
          className="admin-row-action" style={{ color: '#B85C5C' }}>Eliminar</button>
      </div>
    </div>
  );
}

// ─── Empty state ───────────────────────────────────────────────────────────────
function EmptyState({ isSearch }: { isSearch: boolean }) {
  if (isSearch) return (
    <div className="flex flex-col items-center justify-center py-20 gap-2">
      <span className="text-4xl">🔍</span>
      <p className="text-gray-500 font-medium">Sin resultados para esa búsqueda</p>
    </div>
  );
  return (
    <div className="admin-empty-state">
      <span className="admin-empty-icon" aria-hidden="true"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.5 3-6 7-6s7 2.5 7 6"/></svg></span>
      <h2>Todavía no hay autores cargados</h2><p>Agregá los autores de tu catálogo y administrá sus perfiles.</p>
      <Link href="/admin/autores/nuevo" className="admin-primary-action">+ Cargar el primero</Link>
    </div>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────
export default function AdminAutoresPage() {
  const { getAuthors, updateAuthor, deleteAuthor } = useAdminAuthors();

  const [authors, setAuthors] = useState<AdminAuthor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  const fetchAuthors = useCallback(async () => {
    setLoading(true);
    const list = await getAuthors(debouncedSearch);
    setAuthors(list);
    setLoading(false);
  }, [getAuthors, debouncedSearch]);

  useEffect(() => { fetchAuthors(); }, [fetchAuthors]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setDeleteConfirmId(null); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const handleFeaturedToggle = async (id: string, val: boolean) => {
    setUpdatingId(id);
    setAuthors(prev => prev.map(a => a.id === id ? { ...a, featured: val } : a));
    await updateAuthor(id, { featured: val });
    setUpdatingId(null);
  };

  const handleDeleteConfirm = async (id: string) => {
    setDeleteConfirmId(null);
    const ok = await deleteAuthor(id);
    if (ok) setAuthors(prev => prev.filter(a => a.id !== id));
  };

  return (
    <div className="admin-management">
      <div className="admin-management-heading">
        <div className="admin-management-header">
          <div>
            <h1 className="admin-management-title" style={{ color: BRAND, fontFamily: 'var(--font-playfair)' }}>Autores</h1>
            <p className="text-[12px] text-gray-500 mt-1">{authors.length} autor{authors.length !== 1 ? 'es' : ''}</p>
          </div>
          <Link href="/admin/autores/nuevo" className="admin-primary-action">
            + Nuevo autor
          </Link>
        </div>

        <div className="admin-toolbar">
          <div className="relative w-full max-w-lg">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm">🔍</span>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por nombre…" aria-label="Buscar autores"
            className="w-full pl-9 pr-9 py-2 rounded-xl border border-gray-200 text-sm outline-none focus:border-[#345457] focus:shadow-[0_0_0_3px_rgba(52,84,87,0.08)] transition-all bg-white"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-lg leading-none">×</button>
          )}
        </div>
      </div>

      </div>
      <div className="admin-list-panel">
        {loading
          ? Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} />)
          : authors.length === 0
            ? <EmptyState isSearch={Boolean(debouncedSearch)} />
            : authors.map(author => (
                <AuthorRow
                  key={author.id}
                  author={author}
                  onFeaturedToggle={handleFeaturedToggle}
                  onDeleteRequest={id => setDeleteConfirmId(id)}
                  updatingId={updatingId}
                />
              ))
        }
      </div>

      {deleteConfirmId && (() => {
        const target = authors.find(a => a.id === deleteConfirmId);
        if (!target) return null;
        return (
          <AdminDeleteModal
            title="Eliminar autor" description={`¿Eliminar “${target.name}”? Esta acción no se puede deshacer.`}
            onConfirm={() => handleDeleteConfirm(target.id)}
            onCancel={() => setDeleteConfirmId(null)}
          />
        );
      })()}
    </div>
  );
}
