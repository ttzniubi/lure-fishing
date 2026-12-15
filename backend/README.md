# 问卷数据库权限

`001_survey.sql` 是已部署到专用 Supabase 项目的首次迁移，不要在同一数据库重复运行。`summary.sql` 供负责人汇总使用。原始回答不得写入公开 GitHub 仓库。

公开客户端只有 `submit_lure_survey` 执行权限，没有原始表的 SELECT、INSERT、UPDATE、DELETE 权限。RPC 使用固定 search_path、限定版本、参与同意、字段类型、任务范围与长度验证；相同回执重试去重，冲突内容不能覆盖。QA 由负责人标记 `is_test=true` 后排除。

Supabase 安全检查会提示 RLS 没有开放策略，以及匿名用户可执行 SECURITY DEFINER 函数。这里是有意的权限设计：原始表默认拒绝，只有经过校验的写入入口公开。函数不提供答卷列表或原始内容查询；该设置已通过实际公开读取被拒绝、重复提交去重和负责人回读检查。

相关检查规则：[没有 RLS 策略](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)、[匿名执行函数](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable)、[已登录用户执行函数](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)。

该入口用于小规模课程研究，没有验证码，不能阻止所有蓄意重复或垃圾答卷。分析时应核查重复体验、既往经验、原始尺寸回答与开放反馈，不能只按提交数量认定有效样本。
