// Lets the logged-in user change their email or password, or delete their account.
// Both actions ask for the current password; the server checks it.
// This file was created with help from Claude code.

import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api, ApiError } from '../api/ApiClient';
import type { AccountChanges } from '../api/ApiClient';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { messages } from '../lang/en/messages';

const text = messages.account;

function errorMessage(err: unknown) {
    return err instanceof ApiError ? err.message : messages.common.genericError;
}

export default function AccountSettings() {
    const { user, refreshUser } = useCurrentUser();
    const navigate = useNavigate();

    const [email, setEmail] = useState(user.email);
    const [newPassword, setNewPassword] = useState('');
    const [confirmNewPassword, setConfirmNewPassword] = useState('');
    const [currentPassword, setCurrentPassword] = useState('');
    const [deletePassword, setDeletePassword] = useState('');

    const [status, setStatus] = useState<{ kind: 'error' | 'success'; message: string } | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    async function handleSave() {
        const changes: AccountChanges = {};
        if (email.trim().toLowerCase() !== user.email) changes.email = email.trim();
        if (newPassword !== '') changes.newPassword = newPassword;

        if (Object.keys(changes).length === 0) {
            setStatus({ kind: 'error', message: text.nothingChanged });
            return;
        }
        if (newPassword !== confirmNewPassword) {
            setStatus({ kind: 'error', message: messages.auth.passwordsDontMatch });
            return;
        }

        setIsSaving(true);
        setStatus(null);
        try {
            await api.updateMe(currentPassword, changes);
            setNewPassword('');
            setConfirmNewPassword('');
            setCurrentPassword('');
            setStatus({ kind: 'success', message: text.saved });
            await refreshUser();
        } catch (err) {
            setStatus({ kind: 'error', message: errorMessage(err) });
        } finally {
            setIsSaving(false);
        }
    }

    async function handleDelete() {
        if (!window.confirm(text.confirmDelete)) return;

        setIsDeleting(true);
        setDeleteError(null);
        try {
            await api.deleteMe(deletePassword);
            navigate('/login', { replace: true });
        } catch (err) {
            setDeleteError(errorMessage(err));
            setIsDeleting(false);
        }
    }

    return (
        <section className="card">
            <h2>{text.heading}</h2>
            <p>{text.intro}</p>

            <form
                className="stack-form"
                onSubmit={(event) => {
                    event.preventDefault();
                    void handleSave();
                }}
            >
                <label>
                    {text.emailLabel}
                    <input
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                    />
                </label>
                <label>
                    {text.newPasswordLabel}
                    <input
                        type="password"
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                    />
                </label>
                {newPassword !== '' && (
                    <label>
                        {text.confirmNewPasswordLabel}
                        <input
                            type="password"
                            autoComplete="new-password"
                            required
                            value={confirmNewPassword}
                            onChange={(e) => setConfirmNewPassword(e.target.value)}
                        />
                    </label>
                )}
                <label>
                    {text.currentPasswordLabel}
                    <input
                        type="password"
                        autoComplete="current-password"
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                    />
                </label>

                {status && (
                    <p className={status.kind} role={status.kind === 'error' ? 'alert' : 'status'}>
                        {status.message}
                    </p>
                )}

                <button type="submit" disabled={isSaving}>
                    {isSaving ? messages.common.saving : text.save}
                </button>
            </form>

            <h3>{text.deleteHeading}</h3>
            <p>{text.deleteIntro}</p>
            <form
                className="stack-form"
                onSubmit={(event) => {
                    event.preventDefault();
                    void handleDelete();
                }}
            >
                <label>
                    {text.currentPasswordLabel}
                    <input
                        type="password"
                        autoComplete="current-password"
                        required
                        value={deletePassword}
                        onChange={(e) => setDeletePassword(e.target.value)}
                    />
                </label>

                {deleteError && <p className="error" role="alert">{deleteError}</p>}

                <button type="submit" className="danger" disabled={isDeleting}>
                    {isDeleting ? messages.common.deleting : text.deleteButton}
                </button>
            </form>
        </section>
    );
}
