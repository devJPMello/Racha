import {
  activityTypeSchema,
  devicePlatformSchema,
  expenseCategorySchema,
  groupRoleSchema,
  pixKeyTypeSchema,
  splitTypeSchema,
} from '@racha/shared';
import { $Enums } from '../generated/prisma/client';

describe('enums compartilhados', () => {
  it.each([
    ['GroupRole', groupRoleSchema.options, $Enums.GroupRole],
    ['PixKeyType', pixKeyTypeSchema.options, $Enums.PixKeyType],
    ['SplitType', splitTypeSchema.options, $Enums.SplitType],
    ['ExpenseCategory', expenseCategorySchema.options, $Enums.ExpenseCategory],
    ['ActivityType', activityTypeSchema.options, $Enums.ActivityType],
    ['DevicePlatform', devicePlatformSchema.options, $Enums.DevicePlatform],
  ])('%s é igual no @racha/shared e no banco', (_name, shared, database) => {
    expect([...shared]).toEqual(Object.values(database));
  });
});
