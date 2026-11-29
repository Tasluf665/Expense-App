import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, FlatList, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useSelector } from 'react-redux';
import useAppTheme from '../../utils/useAppTheme';
import { headerTop, ms, contentContainer } from '../../utils/responsive';
import { supabase } from '../../lib/supabase';
import { AppAlert } from '../../utils/dialogs';
import { withAlpha } from '../../constant/Palettes';
import { FadeInView, stagger } from '../../components/Motion';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

export default function CategoryListScreen() {
    const router = useRouter();
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const { colors: colors, mode: themeMode } = useAppTheme();
    const styles = React.useMemo(() => makeStyles(colors), [colors]);

    const fetchCategories = async () => {
        try {
            setLoading(true);
            const { data, error } = await supabase
                .from('categories')
                .select('*')
                .order('name', { ascending: true });

            if (error) throw error;
            setCategories(data || []);
        } catch (error) {
            console.error('Error fetching categories:', error);
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchCategories();
        }, [])
    );

    const handleDelete = (id) => {
        AppAlert.alert(
            "Delete Category",
            "Are you sure you want to delete this category?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            const { error } = await supabase
                                .from('categories')
                                .delete()
                                .eq('id', id);
                            if (error) throw error;
                            fetchCategories();
                        } catch (error) {
                            console.error('Error deleting category:', error);
                            AppAlert.alert("Error", "Failed to delete category");
                        }
                    }
                }
            ]
        );
    };

    const seedDefaults = async () => {
        setLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const defaultCategories = [
                // Expenses
                { name: 'Food', icon: 'cutlery', type: 'expense', color: '#FF5555', user_id: user.id },
                { name: 'Shopping', icon: 'shopping-bag', type: 'expense', color: '#FFA500', user_id: user.id },
                { name: 'Transport', icon: 'car', type: 'expense', color: '#3B82F6', user_id: user.id },
                { name: 'Entertainment', icon: 'film', type: 'expense', color: '#8B5CF6', user_id: user.id },
                { name: 'Bills', icon: 'file-text', type: 'expense', color: '#10B981', user_id: user.id },

                // Income
                { name: 'Salary', icon: 'dollar', type: 'income', color: '#00A86B', user_id: user.id },
                { name: 'Business', icon: 'briefcase', type: 'income', color: '#00A86B', user_id: user.id },
                { name: 'Passive Income', icon: 'line-chart', type: 'income', color: '#00A86B', user_id: user.id },
            ];

            const { error } = await supabase.from('categories').insert(defaultCategories);
            if (error) throw error;
            fetchCategories();
        } catch (error) {
            console.error(error);
            AppAlert.alert("Error", "Failed to load defaults");
        } finally {
            setLoading(false);
        }
    };

    const renderItem = ({ item, index }) => (
        <FadeInView delay={stagger(index, 35, 350)} style={[styles.itemContainer, { backgroundColor: colors.cardBackground, borderColor: colors.border }]}>
            <View style={styles.itemLeft}>
                <View style={[styles.iconContainer, { backgroundColor: withAlpha(item.color || colors.primary, 0.14) }]}>
                    <FontAwesome name={item.icon} size={20} color={item.color} />
                </View>
                <View>
                    <Text style={[styles.itemText, { color: colors.textPrimary }]}>{item.name}</Text>
                    <Text style={[styles.itemType, { color: colors.textSecondary }]}>{item.type === 'income' ? 'Income' : 'Expense'}</Text>
                </View>
            </View>
            <TouchableOpacity onPress={() => handleDelete(item.id)} style={[styles.deleteBtn, { backgroundColor: colors.expenseLight }]}>
                <FontAwesome name="trash" size={16} color={colors.expense} />
            </TouchableOpacity>
        </FadeInView>
    );

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()}>
                    <FontAwesome name="arrow-left" size={24} color={colors.textPrimary} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Categories</Text>
                <View style={{ width: 24 }} />
            </View>

            <FlatList
                data={categories}
                renderItem={renderItem}
                keyExtractor={item => item.id}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                    <View style={styles.emptyContainer}>
                        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No categories found.</Text>
                        <TouchableOpacity style={[styles.seedButton, { backgroundColor: colors.cardBackground }]} onPress={seedDefaults}>
                            <Text style={[styles.seedButtonText, { color: colors.textPrimary }]}>Load Defaults</Text>
                        </TouchableOpacity>
                    </View>
                }
            />

            <TouchableOpacity
                style={styles.fab}
                onPress={() => router.push('/(Common)/AddCategoryScreen')}
            >
                <FontAwesome name="plus" size={24} color={colors.onPrimary} />
            </TouchableOpacity>
        </View>
    );
}

const makeStyles = (c) => StyleSheet.create({
    deleteBtn: {
        width: 36,
        height: 36,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    container: {
        flex: 1,
        backgroundColor: c.background,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: headerTop(16),
        paddingBottom: 20,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: c.textPrimary,
    },
    listContent: {
        paddingHorizontal: 20,
        paddingBottom: 100,
    },
    itemContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 14,
        borderRadius: 18,
        borderWidth: 1,
        marginBottom: 10,
    },
    itemLeft: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    iconContainer: {
        width: 40,
        height: 40,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    itemText: {
        fontSize: 16,
        color: c.textPrimary,
        fontWeight: '500',
    },
    itemType: {
        fontSize: 12,
        color: c.textSecondary,
        marginTop: 2,
    },
    emptyContainer: {
        alignItems: 'center',
        marginTop: 50,
        gap: 16,
    },
    emptyText: {
        color: c.textSecondary,
        fontSize: 16,
    },
    seedButton: {
        paddingHorizontal: 24,
        paddingVertical: 12,
        backgroundColor: c.inputBackground,
        borderRadius: 20,
    },
    seedButtonText: {
        color: c.textPrimary,
        fontWeight: '500',
    },
    fab: {
        position: 'absolute',
        bottom: 30,
        right: 30,
        width: 56,
        height: 56,
        borderRadius: 20,
        backgroundColor: c.primary,
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 5,
        shadowColor: c.primary,
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.35,
        shadowRadius: 4,
    },
});
