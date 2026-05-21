import { SpendingRule, ISpendingRule } from './spending-rule.model';

export class SpendingRuleRepository {
  async findAll(userId: string): Promise<ISpendingRule[]> {
    return SpendingRule.find({ userId }).sort({ priority: -1, createdAt: -1 }).lean() as unknown as ISpendingRule[];
  }

  async findById(id: string, userId: string): Promise<ISpendingRule | null> {
    return SpendingRule.findOne({ _id: id, userId }).lean() as unknown as ISpendingRule | null;
  }

  async create(data: Partial<ISpendingRule>): Promise<ISpendingRule> {
    const rule = new SpendingRule(data);
    return rule.save();
  }

  async update(id: string, userId: string, data: Partial<ISpendingRule>): Promise<ISpendingRule | null> {
    return SpendingRule.findOneAndUpdate(
      { _id: id, userId },
      { $set: data },
      { new: true }
    ).lean() as unknown as ISpendingRule | null;
  }

  async delete(id: string, userId: string): Promise<void> {
    await SpendingRule.deleteOne({ _id: id, userId });
  }

  async getActive(userId: string): Promise<ISpendingRule[]> {
    return SpendingRule.find({ userId, isActive: true }).sort({ priority: -1 }).lean() as unknown as ISpendingRule[];
  }
}
