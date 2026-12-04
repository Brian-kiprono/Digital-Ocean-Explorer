import type { UserProfile } from '../../types/ocean';

export interface AuthSessionState {
  isAuthenticated: boolean;
  isCloudConfigured: boolean;
  mode: 'guest' | 'cloud';
  user: UserProfile;
  statusMessage: string;
}

export interface IAuthProvider {
  getSession(): AuthSessionState;
  isCloudAvailable(): boolean;
  signInWithEmail(email: string, password: string): Promise<AuthSessionState>;
  signUpWithEmail(email: string, password: string, displayName: string): Promise<AuthSessionState>;
  requestPasswordReset(email: string): Promise<void>;
  signOut(): Promise<AuthSessionState>;
}

export function isCloudAuthConfigured(): boolean {
  return Boolean(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY,
  );
}

/**
 * Honest Guest Mode provider: never creates fake logins, never stores passwords in localStorage,
 * and clearly informs visitors when cloud accounts are unconfigured.
 */
export class GuestModeAuthProvider implements IAuthProvider {
  private readonly guestProfile: UserProfile = {
    id: 'guest-local-explorer',
    displayName: 'Guest Explorer',
    mode: 'guest',
  };

  isCloudAvailable(): boolean {
    return isCloudAuthConfigured();
  }

  getSession(): AuthSessionState {
    const cloudAvailable = this.isCloudAvailable();
    return {
      isAuthenticated: false,
      isCloudConfigured: cloudAvailable,
      mode: 'guest',
      user: this.guestProfile,
      statusMessage: cloudAvailable
        ? 'Supabase environment detected. Connect @supabase/supabase-js to enable cloud sign-in.'
        : 'Exploring in Guest Mode. All progress is stored locally in IndexedDB on this device.',
    };
  }

  async signInWithEmail(_email: string, _password: string): Promise<AuthSessionState> {
    throw new Error(
      'Cloud authentication is not configured in this local deployment. Configure Supabase credentials to enable account sign-in.',
    );
  }

  async signUpWithEmail(
    _email: string,
    _password: string,
    _displayName: string,
  ): Promise<AuthSessionState> {
    throw new Error(
      'Cloud account registration requires a configured Supabase project. Guest Mode remains fully functional locally.',
    );
  }

  async requestPasswordReset(_email: string): Promise<void> {
    throw new Error('Password reset requires a configured cloud authentication provider.');
  }

  async signOut(): Promise<AuthSessionState> {
    return this.getSession();
  }
}

export const authProvider = new GuestModeAuthProvider();
