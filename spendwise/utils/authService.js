import { supabase } from '../lib/supabase';

export const updateUserProfile = async (name) => {
    try {
        const { data: { user } } = await supabase.auth.getUser();

        // Update user metadata in Supabase Auth
        const { error: authError } = await supabase.auth.updateUser({
            data: { username: name }
        });

        if (authError) throw authError;

        // Update username in users table
        const { error: dbError } = await supabase
            .from('users')
            .update({ username: name })
            .eq('id', user.id);

        if (dbError) throw dbError;
    } catch (error) {
        throw new Error('Error updating profile: ' + error.message);
    }
};

export const changeUserPassword = async (newPassword) => {
    try {
        const { error } = await supabase.auth.updateUser({
            password: newPassword
        });

        if (error) throw error;
    } catch (error) {
        throw new Error('Error changing password: ' + error.message);
    }
};

/**
 * Changes the signed-in user's password after confirming the current one.
 * Re-checking the current password protects an unlocked phone from someone else changing it.
 */
export const changePasswordWithVerification = async ({ currentPassword, newPassword }) => {
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user?.email) throw new Error('Your session has expired. Please log in again.');

    const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
    });
    if (verifyError) {
        if (/invalid login credentials/i.test(verifyError.message)) {
            throw new Error('Your current password is incorrect.');
        }
        throw verifyError;
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
        const msg = error.message || '';
        if (error.code === 'same_password' || /different from the old password/i.test(msg)) {
            throw new Error('The new password must be different from your current one.');
        }
        if (error.code === 'weak_password' || /at least/i.test(msg)) {
            throw new Error(msg || 'Please choose a stronger password.');
        }
        if (error.code === 'reauthentication_needed') {
            throw new Error('For security, please log out, log back in, and try again.');
        }
        throw error;
    }
};
