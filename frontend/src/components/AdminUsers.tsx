// Admin user management: add a user, and edit or delete existing ones inline.
// This file was created with help from Claude code.

import { useState } from 'react';
import { api, ApiError } from '../api/ApiClient';
import type { AdminUserChanges, AdminUserRow, Role } from '../api/ApiClient';
import { messages } from '../lang/en/messages';

const text = messages.admin;
const common = messages.common;
const ROLES: Role[] = ['user', 'admin'];

interface AdminUsersProps {
    users: AdminUserRow[];
    currentUserId: number;
    onCreated: (user: AdminUserRow) => void;
    onUpdated: (user: AdminUserRow) => void;
    onDeleted: (id: number) => void;
}

function errorMessage(err: unknown) {
    return err instanceof ApiError ? err.message : common.genericError;
}

function RoleSelect({ value, onChange }: { value: Role; onChange: (role: Role) => void }) {
    return (
        <select aria-label={text.roleLabel} value={value} onChange={(e) => onChange(e.target.value as Role)}>
            {ROLES.map((role) => (
                <option key={role} value={role}>{text.roles[role]}</option>
            ))}
        </select>
    );
}

export default function AdminUsers({ users, currentUserId, onCreated, onUpdated, onDeleted }: AdminUsersProps) {
    // Add-user form
    const [newEmail, setNewEmail] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [newRole, setNewRole] = useState<Role>('user');
    const [isCreating, setIsCreating] = useState(false);
    const [createError, setCreateError] = useState<string | null>(null);

    // Inline row editing
    const [editingId, setEditingId] = useState<number | null>(null);
    const [draftEmail, setDraftEmail] = useState('');
    const [draftRole, setDraftRole] = useState<Role>('user');
    const [draftPassword, setDraftPassword] = useState('');
    const [busyId, setBusyId] = useState<number | null>(null);
    const [tableError, setTableError] = useState<string | null>(null);

    async function handleCreate() {
        setIsCreating(true);
        setCreateError(null);
        try {
            onCreated(await api.createUser(newEmail.trim(), newPassword, newRole));
            setNewEmail('');
            setNewPassword('');
            setNewRole('user');
        } catch (err) {
            setCreateError(errorMessage(err));
        } finally {
            setIsCreating(false);
        }
    }

    function startEditing(row: AdminUserRow) {
        setEditingId(row.id);
        setDraftEmail(row.email);
        setDraftRole(row.role);
        setDraftPassword('');
        setTableError(null);
    }

    async function run(id: number, action: () => Promise<void>) {
        setBusyId(id);
        setTableError(null);
        try {
            await action();
        } catch (err) {
            setTableError(errorMessage(err));
        } finally {
            setBusyId(null);
        }
    }

    function handleSave(row: AdminUserRow) {
        // Only send what changed.
        const changes: AdminUserChanges = {};
        if (draftEmail.trim().toLowerCase() !== row.email) changes.email = draftEmail.trim();
        if (draftRole !== row.role) changes.role = draftRole;
        if (draftPassword !== '') changes.password = draftPassword;

        if (Object.keys(changes).length === 0) {
            setEditingId(null);
            return;
        }
        void run(row.id, async () => {
            onUpdated(await api.updateUser(row.id, changes));
            setEditingId(null);
        });
    }

    function handleDelete(row: AdminUserRow) {
        if (!window.confirm(text.confirmDeleteUser(row.email))) return;
        void run(row.id, async () => {
            await api.deleteUser(row.id);
            onDeleted(row.id);
        });
    }

    return (
        <>
            <section className="card">
                <h2>{text.createHeading}</h2>
                <form
                    className="health-form"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void handleCreate();
                    }}
                >
                    <label>
                        {text.emailLabel}
                        <input
                            type="email"
                            autoComplete="off"
                            required
                            value={newEmail}
                            onChange={(e) => setNewEmail(e.target.value)}
                        />
                    </label>
                    <label>
                        {text.passwordLabel}
                        <input
                            type="password"
                            autoComplete="new-password"
                            required
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                        />
                    </label>
                    <label>
                        {text.roleLabel}
                        <RoleSelect value={newRole} onChange={setNewRole} />
                    </label>
                    <button type="submit" disabled={isCreating}>
                        {isCreating ? text.creating : text.createButton}
                    </button>
                </form>
                {createError && <p className="error" role="alert">{createError}</p>}
            </section>

            <section className="card">
                <h2>{text.usersHeading}</h2>
                <p className="hint">{text.selfHint}</p>
                {tableError && <p className="error" role="alert">{tableError}</p>}
                <div className="table-scroll">
                    <table>
                        <thead>
                            <tr>
                                <th>{text.columns.email}</th>
                                <th>{text.columns.role}</th>
                                <th>{text.columns.joined}</th>
                                <th>{text.columns.requests}</th>
                                <th>{common.actions}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map((row) => {
                                const isSelf = row.id === currentUserId;
                                const isEditing = editingId === row.id;
                                const isBusy = busyId === row.id;
                                return (
                                    <tr key={row.id}>
                                        <td>
                                            {isEditing ? (
                                                <span className="inline-fields">
                                                    <input
                                                        type="email"
                                                        aria-label={text.emailLabel}
                                                        value={draftEmail}
                                                        onChange={(e) => setDraftEmail(e.target.value)}
                                                    />
                                                    <input
                                                        type="password"
                                                        autoComplete="new-password"
                                                        aria-label={text.newPasswordPlaceholder}
                                                        placeholder={text.newPasswordPlaceholder}
                                                        value={draftPassword}
                                                        onChange={(e) => setDraftPassword(e.target.value)}
                                                    />
                                                </span>
                                            ) : (
                                                <>{row.email} {isSelf && <span className="hint">{text.you}</span>}</>
                                            )}
                                        </td>
                                        <td>
                                            {isEditing && !isSelf ? (
                                                <RoleSelect value={draftRole} onChange={setDraftRole} />
                                            ) : (
                                                text.roles[row.role]
                                            )}
                                        </td>
                                        <td>{new Date(row.createdAt).toLocaleDateString()}</td>
                                        <td>{row.totalRequests}</td>
                                        <td>
                                            <span className="row-actions">
                                                {isEditing ? (
                                                    <>
                                                        <button type="button" disabled={isBusy} onClick={() => handleSave(row)}>
                                                            {isBusy ? common.saving : common.save}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="secondary"
                                                            disabled={isBusy}
                                                            onClick={() => setEditingId(null)}
                                                        >
                                                            {common.cancel}
                                                        </button>
                                                    </>
                                                ) : (
                                                    <>
                                                        <button
                                                            type="button"
                                                            className="secondary"
                                                            disabled={busyId !== null}
                                                            onClick={() => startEditing(row)}
                                                        >
                                                            {common.edit}
                                                        </button>
                                                        {!isSelf && (
                                                            <button
                                                                type="button"
                                                                className="danger"
                                                                disabled={busyId !== null}
                                                                onClick={() => handleDelete(row)}
                                                            >
                                                                {isBusy ? common.deleting : common.delete}
                                                            </button>
                                                        )}
                                                    </>
                                                )}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </section>
        </>
    );
}
