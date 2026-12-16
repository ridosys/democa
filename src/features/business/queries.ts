import "server-only";
import { prisma } from "@/lib/prisma";
import { getSystemSettingsRow } from "@/features/settings/queries";
import {
  FEATURE_KEYS,
  resolveFeatures,
  withDefaults,
  type FeatureKey,
} from "@/lib/feature-catalog";

export type BusinessTypeRow = {
  id: string;
  key: string;
  name: string;
  isSystem: boolean;
};

export async function getActiveBusinessType(): Promise<BusinessTypeRow | null> {
  const settingsRow = await getSystemSettingsRow();
  if (settingsRow?.businessTypeId) {
    const businessType = await prisma.businessTypeDef.findUnique({
      where: { id: settingsRow.businessTypeId },
    });
    if (businessType) return businessType;
  }
  return prisma.businessTypeDef.findUnique({ where: { key: "RETAIL" } });
}

export async function getAllBusinessTypes(): Promise<BusinessTypeRow[]> {
  return prisma.businessTypeDef.findMany({ orderBy: { createdAt: "asc" } });
}

export async function getFeatureDefaultsFor(
  businessTypeId: string,
): Promise<Record<FeatureKey, boolean>> {
  const rows = await prisma.featureDefault.findMany({
    where: { businessTypeId },
  });
  return presetFromRows(rows);
}

function presetFromRows(rows: { key: string; enabled: boolean }[]) {
  const partial: Partial<Record<FeatureKey, boolean>> = {};
  for (const row of rows) {
    if ((FEATURE_KEYS as readonly string[]).includes(row.key)) {
      partial[row.key as FeatureKey] = row.enabled;
    }
  }
  return withDefaults(partial);
}

export type FeatureRow = {
  key: FeatureKey;
  enabled: boolean;
  isOverridden: boolean;
};

export async function getBusinessSettingsView(): Promise<{
  businessTypes: BusinessTypeRow[];
  activeBusinessTypeId: string | null;
  features: FeatureRow[];
  presetsByBusinessType: Record<string, Record<FeatureKey, boolean>>;
}> {
  const [types, settings, overrideRows] = await Promise.all([
    prisma.businessTypeDef.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true, key: true, name: true, isSystem: true,
        featureDefaults: { select: { key: true, enabled: true } },
      },
    }),
    getSystemSettingsRow(),
    prisma.featureOverride.findMany({ select: { key: true, enabled: true } }),
  ]);
  const businessTypes = types.map(({ id, key, name, isSystem }) => ({ id, key, name, isSystem }));
  const activeBusinessType =
    businessTypes.find((type) => type.id === settings?.businessTypeId) ??
    businessTypes.find((type) => type.key === "RETAIL");
  const presetEntries = types.map(({ id, featureDefaults }) =>
    [id, presetFromRows(featureDefaults)] as const,
  );

  const overriddenKeys = new Set(overrideRows.map((row) => row.key));
  const overrides: Partial<Record<FeatureKey, boolean>> = {};
  for (const row of overrideRows) {
    if ((FEATURE_KEYS as readonly string[]).includes(row.key)) {
      overrides[row.key as FeatureKey] = row.enabled;
    }
  }

  const presetsByBusinessType = Object.fromEntries(presetEntries);
  const activePreset = activeBusinessType
    ? (presetsByBusinessType[activeBusinessType.id] ?? withDefaults({}))
    : withDefaults({});
  const resolved = resolveFeatures(activePreset, overrides);

  return {
    businessTypes,
    activeBusinessTypeId: activeBusinessType?.id ?? null,
    features: FEATURE_KEYS.map((key) => ({
      key,
      enabled: resolved[key],
      isOverridden: overriddenKeys.has(key),
    })),
    presetsByBusinessType,
  };
}
