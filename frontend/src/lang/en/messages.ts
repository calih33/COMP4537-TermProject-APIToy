// All user-facing strings live here (no hard-coded messages in components).
// This file was written with help from Claude code.

export const messages = {
    appTitle: 'Toy Blaster Control',

    common: {
        loading: 'Loading...',
        logout: 'Log out',
        signedInAs: (email: string) => `Signed in as ${email}`,
        genericError: 'Something went wrong. Please try again later.',
        freeCallsExhausted: (limit: number) =>
            `You have used all ${limit} free API calls. Your service will continue, but your free allowance has been exhausted.`,
        edit: 'Edit',
        save: 'Save',
        saving: 'Saving…',
        cancel: 'Cancel',
        delete: 'Delete',
        deleting: 'Deleting…',
        actions: 'Actions',
    },

    user: {
        heading: 'Dashboard',
        adminLink: 'Go to admin page',
        usageHeading: 'API usage',
        usageCount: (count: number, limit: number) =>
            `You have made ${count} API ${count === 1 ? 'request' : 'requests'}. Your free allowance is ${limit} calls.`,
        demoHeading: 'Try a health event',
        demoIntro:
            'Enter the player\'s health before and after a hit. The AI decides how long the blaster fires, and the server checks that time against the safety limits.',
        previousHealthLabel: 'Health before (0-100)',
        currentHealthLabel: 'Health after (0-100)',
        submit: 'Send health event',
        submitting: 'Waiting for the AI…',
        invalidHealth: (max: number) =>
            `Use whole numbers from 0 to ${max}. Health after can't be higher than health before.`,
        healthLost: 'Health lost',
        suggestedSeconds: 'Firing time chosen',
        approvedSeconds: 'Firing time approved by the safety check',
        seconds: (value: number) => `${value} ${value === 1 ? 'second' : 'seconds'}`,
        decidedBy: 'Decided by',
        decidedByAi: 'Jev AI',
        decidedByFormula: 'Backup formula (AI unavailable)',
        reason: 'Reasoning',

        historyHeading: 'Your health events',
        historyIntro: 'Queued events can be edited (the AI decides again) or deleted.',
        noEvents: 'No health events yet. Send one above.',
        healthChange: (before: number, after: number) => `${before} → ${after}`,
        beforeLabel: 'Before',
        afterLabel: 'After',
        confirmDeleteEvent: 'Delete this health event?',
        columns: {
            sent: 'Sent',
            health: 'Health',
            lost: 'Lost',
            firingTime: 'Fires for',
            decidedBy: 'Decided by',
            status: 'Status',
        },
        status: {
            queued: 'Queued',
            fired: 'Fired',
            blocked: 'Blocked',
        },
    },

    account: {
        heading: 'Account',
        intro: 'Change your email or password. Enter your current password to confirm.',
        emailLabel: 'Email',
        newPasswordLabel: 'New password (leave blank to keep it)',
        confirmNewPasswordLabel: 'Confirm new password',
        currentPasswordLabel: 'Current password',
        save: 'Save changes',
        saved: 'Your account was updated.',
        nothingChanged: 'Change your email or password first.',
        deleteHeading: 'Delete account',
        deleteIntro: 'This permanently deletes your account, your health events and your usage history.',
        deleteButton: 'Delete my account',
        confirmDelete: 'Permanently delete your account? This cannot be undone.',
    },

    auth: {
        emailLabel: 'Email',
        passwordLabel: 'Password',
        confirmPasswordLabel: 'Confirm password',
        passwordsDontMatch: 'The passwords don\'t match.',

        loginHeading: 'Log in',
        loginButton: 'Log in',
        loggingIn: 'Logging in…',
        noAccount: 'Don\'t have an account?',
        registerLink: 'Register',

        registerHeading: 'Create an account',
        registerButton: 'Create account',
        registering: 'Creating account…',
        haveAccount: 'Already have an account?',
        loginLink: 'Log in',
    },

    admin: {
        heading: 'Admin',
        userPageLink: 'Go to user page',
        forbidden: 'You don\'t have permission to view this page.',
        usersHeading: 'Registered users',
        statsHeading: 'API usage by endpoint',
        noStats: 'No API requests recorded yet.',
        createHeading: 'Add a user',
        createButton: 'Add user',
        creating: 'Adding…',
        emailLabel: 'Email',
        passwordLabel: 'Password',
        roleLabel: 'Role',
        newPasswordPlaceholder: 'New password (optional)',
        you: '(you)',
        selfHint: 'You can\'t change your own role here. To delete your own account, use the account section of the user page.',
        confirmDeleteUser: (email: string) =>
            `Delete ${email}? Their health events and usage history are deleted too.`,
        roles: {
            user: 'user',
            admin: 'admin',
        },
        columns: {
            email: 'Email',
            role: 'Role',
            joined: 'Joined',
            requests: 'Requests',
            method: 'Method',
            endpoint: 'Endpoint',
        },
    },
};