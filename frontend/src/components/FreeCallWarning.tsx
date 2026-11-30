// Warns the user once the server says all their free API calls are used. Service continues.
// This file was created with help from Claude code.

import { useCurrentUser } from '../hooks/useCurrentUser';
import { messages } from '../lang/en/messages';

export default function FreeCallWarning() {
    const { user } = useCurrentUser();
    if (!user.freeCallsExhausted) return null;

    return (
        <p className="warning" role="status">
            {messages.common.freeCallsExhausted(user.freeCallLimit)}
        </p>
    );
}
