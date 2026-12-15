import { create } from 'zustand';
import { message } from '../lib/feedback';
import { getCurrentUser, type UserInfo } from '../api/validated/auth';
import { getErrorText, toApiError } from '../lib/http';
import i18next from '../locales/i18n';

export interface User {
    displayName: string;
    photoURL: string;
    username: string;
}

interface UserState {
    user: User | null;
    loading: boolean;
    initialized: boolean;
    fetchUser: () => Promise<void>;
    clearUser: () => void;
}

function normalizeUser(user: UserInfo): User {
    return {
        username: user.username,
        displayName: user.displayName ?? '',
        photoURL: user.photoURL ?? '',
    };
}

export const useUserStore = create<UserState>((set, get) => ({
    user: null,
    loading: false,
    initialized: false,

    fetchUser: async () => {
        if (get().loading) return;
        set({ loading: true });
        try {
            const user = await getCurrentUser();
            set({ user: normalizeUser(user), loading: false, initialized: true });
        } catch (err: unknown) {
            const apiError = toApiError(err);
            if (apiError.status !== 401) {
                console.error('fetch user failed:', getErrorText(err));
                message.warning(i18next.t('error.fetchUserFailed'));
            }
            set({ user: null, loading: false, initialized: true });
        }
    },

    clearUser: () => {
        set({ user: null, loading: false, initialized: false });
    },
}));
