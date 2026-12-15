import { getKv, saveKv } from "../api/validated/kv";

export type ModPreferenceValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | ModPreferenceValue[]
  | { [key: string]: ModPreferenceValue };

// 单个模组的配置项值来自 Lua 配置
export type ModPreferenceConfig = Record<string, ModPreferenceValue>;

// 模组偏好配置类型
export interface ModPreferences {
  [modid: string]: ModPreferenceConfig;
}

// Hook 返回类型
export interface UseModPreferencesReturn {
  getAllPreferences: () => Promise<ModPreferences>;
  getModPreference: (modid: string) => Promise<ModPreferenceConfig | null>;
  saveModPreference: (modid: string, config: ModPreferenceConfig) => Promise<boolean>;
  applyPreference: (modid: string, preferences: ModPreferences) => ModPreferenceConfig | null;
  deleteModPreference: (modid: string) => Promise<boolean>;
}

const KV_KEY = 'mod-preferences';

const getDefaultPreferences = (): ModPreferences => ({});

export const useModPreferences = (): UseModPreferencesReturn => {
  // 获取所有模组偏好配置
  const getAllPreferences = async (): Promise<ModPreferences> => {
    try {
      const value = await getKv(KV_KEY);
      if (value) {
        return JSON.parse(value) as ModPreferences;
      }
      return getDefaultPreferences();
    } catch (error) {
      console.error('Failed to get mod preferences:', error);
      return getDefaultPreferences();
    }
  };

  // 获取单个模组的偏好配置
  const getModPreference = async (modid: string): Promise<ModPreferenceConfig | null> => {
    try {
      const preferences = await getAllPreferences();
      return preferences[modid] || null;
    } catch (error) {
      console.error('Failed to get mod preference:', error);
      return null;
    }
  };

  // 保存单个模组的偏好配置
  const saveModPreference = async (modid: string, config: ModPreferenceConfig): Promise<boolean> => {
    try {
      const preferences = await getAllPreferences();
      preferences[modid] = config;
      await saveKv(KV_KEY, JSON.stringify(preferences));
      return true;
    } catch (error) {
      console.error('Failed to save mod preference:', error);
      return false;
    }
  };

  // 应用偏好配置到模组
  const applyPreference = (modid: string, preferences: ModPreferences): ModPreferenceConfig | null => {
    try {
      if (preferences && preferences[modid]) {
        return preferences[modid];
      }
      return null;
    } catch (error) {
      console.error('Failed to apply preference:', error);
      return null;
    }
  };

  // 删除单个模组的偏好配置
  const deleteModPreference = async (modid: string): Promise<boolean> => {
    try {
      const preferences = await getAllPreferences();
      delete preferences[modid];
      await saveKv(KV_KEY, JSON.stringify(preferences));
      return true;
    } catch (error) {
      console.error('Failed to delete mod preference:', error);
      return false;
    }
  };

  return {
    getAllPreferences,
    getModPreference,
    saveModPreference,
    applyPreference,
    deleteModPreference,
  };
};
