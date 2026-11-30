// Table of the user's health events, with inline edit (queued events only) and delete.
// This file was created with help from Claude code.

import { useState } from 'react';
import { api, ApiError } from '../api/ApiClient';
import type { HealthEvent } from '../api/ApiClient';
import { messages } from '../lang/en/messages';
import { isValidHealthChange } from '../utils/health';

const text = messages.user;
const common = messages.common;

interface HealthEventTableProps {
    events: HealthEvent[];
    onUpdated: (event: HealthEvent) => void;
    onDeleted: (id: number) => void;
}

export default function HealthEventTable({ events, onUpdated, onDeleted }: HealthEventTableProps) {
    const [editingId, setEditingId] = useState<number | null>(null);
    const [draftBefore, setDraftBefore] = useState('');
    const [draftAfter, setDraftAfter] = useState('');
    const [busyId, setBusyId] = useState<number | null>(null);
    const [error, setError] = useState<string | null>(null);

    function startEditing(event: HealthEvent) {
        setEditingId(event.id);
        setDraftBefore(String(event.previousHealth));
        setDraftAfter(String(event.currentHealth));
        setError(null);
    }

    async function run(id: number, action: () => Promise<void>) {
        setBusyId(id);
        setError(null);
        try {
            await action();
        } catch (err) {
            setError(err instanceof ApiError ? err.message : common.genericError);
        } finally {
            setBusyId(null);
        }
    }

    function handleSave(event: HealthEvent) {
        const before = Number(draftBefore);
        const after = Number(draftAfter);
        if (!isValidHealthChange(before, after, event.maxHealth)) {
            setError(text.invalidHealth(event.maxHealth));
            return;
        }
        void run(event.id, async () => {
            onUpdated(await api.updateHealthEvent(event.id, before, after, event.maxHealth));
            setEditingId(null);
        });
    }

    function handleDelete(event: HealthEvent) {
        if (!window.confirm(text.confirmDeleteEvent)) return;
        void run(event.id, async () => {
            await api.deleteHealthEvent(event.id);
            onDeleted(event.id);
        });
    }

    if (events.length === 0) return <p>{text.noEvents}</p>;

    return (
        <>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="table-scroll">
                <table>
                    <thead>
                        <tr>
                            <th>{text.columns.sent}</th>
                            <th>{text.columns.health}</th>
                            <th>{text.columns.lost}</th>
                            <th>{text.columns.firingTime}</th>
                            <th>{text.columns.decidedBy}</th>
                            <th>{text.columns.status}</th>
                            <th>{common.actions}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {events.map((event) => {
                            const isEditing = editingId === event.id;
                            const isBusy = busyId === event.id;
                            return (
                                <tr key={event.id}>
                                    <td>{new Date(event.createdAt).toLocaleString()}</td>
                                    <td>
                                        {isEditing ? (
                                            <span className="inline-fields">
                                                <input
                                                    className="small-input"
                                                    type="number"
                                                    min={0}
                                                    max={event.maxHealth}
                                                    aria-label={text.beforeLabel}
                                                    value={draftBefore}
                                                    onChange={(e) => setDraftBefore(e.target.value)}
                                                />
                                                →
                                                <input
                                                    className="small-input"
                                                    type="number"
                                                    min={0}
                                                    max={event.maxHealth}
                                                    aria-label={text.afterLabel}
                                                    value={draftAfter}
                                                    onChange={(e) => setDraftAfter(e.target.value)}
                                                />
                                            </span>
                                        ) : (
                                            text.healthChange(event.previousHealth, event.currentHealth)
                                        )}
                                    </td>
                                    <td>{event.healthLost}</td>
                                    <td title={event.reason}>{text.seconds(event.approvedSeconds)}</td>
                                    <td>{event.decidedBy === 'ai' ? text.decidedByAi : text.decidedByFormula}</td>
                                    <td>{text.status[event.status]}</td>
                                    <td>
                                        <span className="row-actions">
                                            {isEditing ? (
                                                <>
                                                    <button type="button" disabled={isBusy} onClick={() => handleSave(event)}>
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
                                                    {event.status === 'queued' && (
                                                        <button
                                                            type="button"
                                                            className="secondary"
                                                            disabled={busyId !== null}
                                                            onClick={() => startEditing(event)}
                                                        >
                                                            {common.edit}
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        className="danger"
                                                        disabled={busyId !== null}
                                                        onClick={() => handleDelete(event)}
                                                    >
                                                        {isBusy ? common.deleting : common.delete}
                                                    </button>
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
        </>
    );
}
