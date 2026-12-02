// Shows email, API usage, the AI health-event demo, the user's event history, and account settings.
// This file was created with help from Claude code.

import { useEffect, useState } from 'react';
import { api, ApiError } from '../api/ApiClient';
import type { HealthEvent } from '../api/ApiClient';
import AccountSettings from '../components/AccountSettings';
import FreeCallWarning from '../components/FreeCallWarning';
import HealthEventTable from '../components/HealthEventTable';
import PageHeader from '../components/PageHeader';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { messages } from '../lang/en/messages';
import { DEFAULT_MAX_HEALTH, isValidHealthChange } from '../utils/health';

const text = messages.user;

export default function UserPage() {
    const { user } = useCurrentUser();

    const [previousHealth, setPreviousHealth] = useState('100');
    const [currentHealth, setCurrentHealth] = useState('70');
    const [result, setResult] = useState<HealthEvent | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [events, setEvents] = useState<HealthEvent[] | null>(null);
    const [eventsError, setEventsError] = useState<string | null>(null);

    useEffect(() => {
        let ignore = false;
        api.getHealthEvents()
            .then((rows) => {
                if (!ignore) setEvents(rows);
            })
            .catch(() => {
                if (!ignore) setEventsError(messages.common.genericError);
            });
        return () => {
            ignore = true;
        };
    }, []);

    async function handleSubmit() {
        const before = Number(previousHealth);
        const after = Number(currentHealth);
        if (!isValidHealthChange(before, after)) {
            setError(text.invalidHealth(DEFAULT_MAX_HEALTH));
            return;
        }

        setIsSubmitting(true);
        setError(null);
        setResult(null);
        try {
            const event = await api.sendHealthEvent(before, after);
            setResult(event);
            setEvents((current) => (current ? [event, ...current] : current));
        } catch (err) {
            setError(err instanceof ApiError ? err.message : messages.common.genericError);
        } finally {
            setIsSubmitting(false);
        }
    }

    function handleEventUpdated(updated: HealthEvent) {
        setEvents((current) => current?.map((event) => (event.id === updated.id ? updated : event)) ?? null);
        if (result?.id === updated.id) setResult(updated);
    }

    function handleEventDeleted(id: number) {
        setEvents((current) => current?.filter((event) => event.id !== id) ?? null);
        if (result?.id === id) setResult(null);
    }

    return (
        <main className="page">
            <PageHeader
                title={text.heading}
                email={user.email}
                link={user.role === 'admin' ? { to: '/admin', label: text.adminLink } : undefined}
            />
            <FreeCallWarning />

            <section className="card">
                <h2>{text.usageHeading}</h2>
                <p>{text.usageCount(user.totalRequests, user.freeCallLimit)}</p>
            </section>

            <section className="card">
                <h2>{text.demoHeading}</h2>
                <p>{text.demoIntro}</p>

                <form
                    className="health-form"
                    onSubmit={(event) => {
                        event.preventDefault(); // stop the browser from reloading the page
                        void handleSubmit();
                    }}
                >
                    <label>
                        {text.previousHealthLabel}
                        <input
                            type="number"
                            min={0}
                            max={DEFAULT_MAX_HEALTH}
                            step={1}
                            required
                            value={previousHealth}
                            onChange={(e) => setPreviousHealth(e.target.value)}
                        />
                    </label>
                    <label>
                        {text.currentHealthLabel}
                        <input
                            type="number"
                            min={0}
                            max={DEFAULT_MAX_HEALTH}
                            step={1}
                            required
                            value={currentHealth}
                            onChange={(e) => setCurrentHealth(e.target.value)}
                        />
                    </label>
                    <button type="submit" disabled={isSubmitting}>
                        {isSubmitting ? text.submitting : text.submit}
                    </button>
                </form>

                {error && <p className="error" role="alert">{error}</p>}

                {result && (
                    <dl className="result">
                        <dt>{text.healthLost}</dt>
                        <dd>{result.healthLost}</dd>
                        <dt>{text.suggestedSeconds}</dt>
                        <dd>{text.seconds(result.suggestedSeconds)}</dd>
                        <dt>{text.approvedSeconds}</dt>
                        <dd>{text.seconds(result.approvedSeconds)}</dd>
                        <dt>{text.decidedBy}</dt>
                        <dd>{result.decidedBy === 'ai' ? text.decidedByAi : text.decidedByFormula}</dd>
                        <dt>{text.reason}</dt>
                        <dd>{result.reason}</dd>
                    </dl>
                )}
            </section>

            <section className="card">
                <h2>{text.historyHeading}</h2>
                <p className="hint">{text.historyIntro}</p>
                {eventsError && <p className="error" role="alert">{eventsError}</p>}
                {!eventsError && !events && <p>{messages.common.loading}</p>}
                {events && (
                    <HealthEventTable
                        events={events}
                        onUpdated={handleEventUpdated}
                        onDeleted={handleEventDeleted}
                    />
                )}
            </section>

            <AccountSettings />
        </main>
    );
}
