---
title: "Hortval Command Reference: Every Command and Exit Code"
description: "Every hortval command with its options and the exit codes it returns, generated from the binary's own help so it matches the version you run."
sidebar_label: Command reference
slug: /reference/cli
---

import ServeHelp from './_cli/serve.help.md';
import ServeExitCodes from './_cli/serve.exit-codes.md';
import StopHelp from './_cli/stop.help.md';
import StopExitCodes from './_cli/stop.exit-codes.md';
import StatusHelp from './_cli/status.help.md';
import StatusExitCodes from './_cli/status.exit-codes.md';
import InitHelp from './_cli/init.help.md';
import InitExitCodes from './_cli/init.exit-codes.md';
import ValidateHelp from './_cli/validate.help.md';
import ValidateExitCodes from './_cli/validate.exit-codes.md';
import LicenseHelp from './_cli/license.help.md';
import LicenseInstallHelp from './_cli/license-install.help.md';
import LicenseInstallExitCodes from './_cli/license-install.exit-codes.md';
import LicenseRegisterHelp from './_cli/license-register.help.md';
import LicenseRegisterExitCodes from './_cli/license-register.exit-codes.md';
import LicenseRefreshHelp from './_cli/license-refresh.help.md';
import LicenseRefreshExitCodes from './_cli/license-refresh.exit-codes.md';
import LicenseAcknowledgeDegradedHelp from './_cli/license-acknowledge-degraded.help.md';
import LicenseAcknowledgeDegradedExitCodes from './_cli/license-acknowledge-degraded.exit-codes.md';
import LicenseForceGraceHelp from './_cli/license-force-grace.help.md';
import LicenseForceGraceExitCodes from './_cli/license-force-grace.exit-codes.md';
import ColdStartHelp from './_cli/cold-start.help.md';
import ColdStartInitHelp from './_cli/cold-start-init.help.md';
import ColdStartInitExitCodes from './_cli/cold-start-init.exit-codes.md';
import ColdStartExtendHelp from './_cli/cold-start-extend.help.md';
import ColdStartExtendExitCodes from './_cli/cold-start-extend.exit-codes.md';
import ColdStartSwitchHelp from './_cli/cold-start-switch.help.md';
import ColdStartSwitchExitCodes from './_cli/cold-start-switch.exit-codes.md';
import ColdStartStatusHelp from './_cli/cold-start-status.help.md';
import ColdStartStatusExitCodes from './_cli/cold-start-status.exit-codes.md';
import BackupHelp from './_cli/backup.help.md';
import BackupCreateHelp from './_cli/backup-create.help.md';
import BackupCreateExitCodes from './_cli/backup-create.exit-codes.md';
import BackupVerifyHelp from './_cli/backup-verify.help.md';
import BackupVerifyExitCodes from './_cli/backup-verify.exit-codes.md';
import AuditHelp from './_cli/audit.help.md';
import AuditVerifyHelp from './_cli/audit-verify.help.md';
import AuditVerifyExitCodes from './_cli/audit-verify.exit-codes.md';
import AuditKeysHelp from './_cli/audit-keys.help.md';
import AuditKeysExitCodes from './_cli/audit-keys.exit-codes.md';
import AuditRotateKeyHelp from './_cli/audit-rotate-key.help.md';
import AuditRotateKeyExitCodes from './_cli/audit-rotate-key.exit-codes.md';
import AuditRevokeKeyHelp from './_cli/audit-revoke-key.help.md';
import AuditRevokeKeyExitCodes from './_cli/audit-revoke-key.exit-codes.md';
import AuditListServersHelp from './_cli/audit-list-servers.help.md';
import AuditListServersExitCodes from './_cli/audit-list-servers.exit-codes.md';
import NodeHelp from './_cli/node.help.md';
import NodeJoinHelp from './_cli/node-join.help.md';
import NodeJoinExitCodes from './_cli/node-join.exit-codes.md';
import NodeRenameHelp from './_cli/node-rename.help.md';
import NodeRenameExitCodes from './_cli/node-rename.exit-codes.md';
import AuthorityHelp from './_cli/authority.help.md';
import AuthorityListHelp from './_cli/authority-list.help.md';
import AuthorityListExitCodes from './_cli/authority-list.exit-codes.md';
import AuthorityShowHelp from './_cli/authority-show.help.md';
import AuthorityShowExitCodes from './_cli/authority-show.exit-codes.md';
import AuthorityUnlockHelp from './_cli/authority-unlock.help.md';
import AuthorityUnlockExitCodes from './_cli/authority-unlock.exit-codes.md';
import AuthorityIssueHelp from './_cli/authority-issue.help.md';
import AuthorityIssueExitCodes from './_cli/authority-issue.exit-codes.md';
import AuthorityRevokeHelp from './_cli/authority-revoke.help.md';
import AuthorityRevokeExitCodes from './_cli/authority-revoke.exit-codes.md';
import AuthorityMarkRevokedHelp from './_cli/authority-mark-revoked.help.md';
import AuthorityMarkRevokedExitCodes from './_cli/authority-mark-revoked.exit-codes.md';
import DiagHelp from './_cli/diag.help.md';
import DiagExitCodes from './_cli/diag.exit-codes.md';
import InstallHelp from './_cli/install.help.md';
import InstallExitCodes from './_cli/install.exit-codes.md';
import UninstallHelp from './_cli/uninstall.help.md';
import UninstallExitCodes from './_cli/uninstall.exit-codes.md';
import AdcsHelp from './_cli/adcs.help.md';
import AdcsCheckHelp from './_cli/adcs-check.help.md';
import AdcsCheckExitCodes from './_cli/adcs-check.exit-codes.md';
import DatabaseHelp from './_cli/database.help.md';
import DatabaseCheckHelp from './_cli/database-check.help.md';
import DatabaseCheckExitCodes from './_cli/database-check.exit-codes.md';
import DatabaseMigrateHelp from './_cli/database-migrate.help.md';
import DatabaseMigrateExitCodes from './_cli/database-migrate.exit-codes.md';
import ServiceHelp from './_cli/service.help.md';
import ServiceCancelHelp from './_cli/service-cancel.help.md';
import ServiceCancelExitCodes from './_cli/service-cancel.exit-codes.md';
import ServiceCredentialsHelp from './_cli/service-credentials.help.md';
import ServiceCredentialsExitCodes from './_cli/service-credentials.exit-codes.md';
import ServiceEventlogHelp from './_cli/service-eventlog.help.md';
import ServiceEventlogExitCodes from './_cli/service-eventlog.exit-codes.md';
import ServiceSelftestHelp from './_cli/service-selftest.help.md';
import ServiceSelftestExitCodes from './_cli/service-selftest.exit-codes.md';
import ServicePreshutdownHelp from './_cli/service-preshutdown.help.md';
import ServicePreshutdownExitCodes from './_cli/service-preshutdown.exit-codes.md';
import VersionHelp from './_cli/version.help.md';
import VersionExitCodes from './_cli/version.exit-codes.md';
import Commands from './_cli/commands.md';
import ConfigSearch from './_cli/config-search.md';
import Glossary from './_cli/glossary.md';

{/* Generated by tools/clidoc from hortval -h. Do not edit: regenerate. */}

Every command `hortval` accepts from an operator, with its options and the exit codes it returns. The `internal` commands are not listed: the product runs them itself, so you may meet one in a log without finding it here.

## Commands {#commands}

<Commands />

## Where -f is searched {#config-search}

<ConfigSearch />

## Words this product uses {#glossary}

<Glossary />

## hortval serve {#serve}

<ServeHelp />

### Exit codes {#exit-codes-serve}

<ServeExitCodes />

## hortval stop {#stop}

<StopHelp />

### Exit codes {#exit-codes-stop}

<StopExitCodes />

## hortval status {#status}

<StatusHelp />

### Exit codes {#exit-codes-status}

<StatusExitCodes />

## hortval init {#init}

<InitHelp />

### Exit codes {#exit-codes-init}

<InitExitCodes />

## hortval validate {#validate}

<ValidateHelp />

### Exit codes {#exit-codes-validate}

<ValidateExitCodes />

## hortval license {#license}

<LicenseHelp />

## hortval license install {#license-install}

<LicenseInstallHelp />

### Exit codes {#exit-codes-license-install}

<LicenseInstallExitCodes />

## hortval license register {#license-register}

<LicenseRegisterHelp />

### Exit codes {#exit-codes-license-register}

<LicenseRegisterExitCodes />

## hortval license refresh {#license-refresh}

<LicenseRefreshHelp />

### Exit codes {#exit-codes-license-refresh}

<LicenseRefreshExitCodes />

## hortval license acknowledge-degraded {#license-acknowledge-degraded}

<LicenseAcknowledgeDegradedHelp />

### Exit codes {#exit-codes-license-acknowledge-degraded}

<LicenseAcknowledgeDegradedExitCodes />

## hortval license force-grace {#license-force-grace}

<LicenseForceGraceHelp />

### Exit codes {#exit-codes-license-force-grace}

<LicenseForceGraceExitCodes />

## hortval cold-start {#cold-start}

<ColdStartHelp />

## hortval cold-start init {#cold-start-init}

<ColdStartInitHelp />

### Exit codes {#exit-codes-cold-start-init}

<ColdStartInitExitCodes />

## hortval cold-start extend {#cold-start-extend}

<ColdStartExtendHelp />

### Exit codes {#exit-codes-cold-start-extend}

<ColdStartExtendExitCodes />

## hortval cold-start switch {#cold-start-switch}

<ColdStartSwitchHelp />

### Exit codes {#exit-codes-cold-start-switch}

<ColdStartSwitchExitCodes />

## hortval cold-start status {#cold-start-status}

<ColdStartStatusHelp />

### Exit codes {#exit-codes-cold-start-status}

<ColdStartStatusExitCodes />

## hortval backup {#backup}

<BackupHelp />

## hortval backup create {#backup-create}

<BackupCreateHelp />

### Exit codes {#exit-codes-backup-create}

<BackupCreateExitCodes />

## hortval backup verify {#backup-verify}

<BackupVerifyHelp />

### Exit codes {#exit-codes-backup-verify}

<BackupVerifyExitCodes />

## hortval audit {#audit}

<AuditHelp />

## hortval audit verify {#audit-verify}

<AuditVerifyHelp />

### Exit codes {#exit-codes-audit-verify}

<AuditVerifyExitCodes />

## hortval audit keys {#audit-keys}

<AuditKeysHelp />

### Exit codes {#exit-codes-audit-keys}

<AuditKeysExitCodes />

## hortval audit rotate-key {#audit-rotate-key}

<AuditRotateKeyHelp />

### Exit codes {#exit-codes-audit-rotate-key}

<AuditRotateKeyExitCodes />

## hortval audit revoke-key {#audit-revoke-key}

<AuditRevokeKeyHelp />

### Exit codes {#exit-codes-audit-revoke-key}

<AuditRevokeKeyExitCodes />

## hortval audit list-servers {#audit-list-servers}

<AuditListServersHelp />

### Exit codes {#exit-codes-audit-list-servers}

<AuditListServersExitCodes />

## hortval node {#node}

<NodeHelp />

## hortval node join {#node-join}

<NodeJoinHelp />

### Exit codes {#exit-codes-node-join}

<NodeJoinExitCodes />

## hortval node rename {#node-rename}

<NodeRenameHelp />

### Exit codes {#exit-codes-node-rename}

<NodeRenameExitCodes />

## hortval authority {#authority}

<AuthorityHelp />

## hortval authority list {#authority-list}

<AuthorityListHelp />

### Exit codes {#exit-codes-authority-list}

<AuthorityListExitCodes />

## hortval authority show {#authority-show}

<AuthorityShowHelp />

### Exit codes {#exit-codes-authority-show}

<AuthorityShowExitCodes />

## hortval authority unlock {#authority-unlock}

<AuthorityUnlockHelp />

### Exit codes {#exit-codes-authority-unlock}

<AuthorityUnlockExitCodes />

## hortval authority issue {#authority-issue}

<AuthorityIssueHelp />

### Exit codes {#exit-codes-authority-issue}

<AuthorityIssueExitCodes />

## hortval authority revoke {#authority-revoke}

<AuthorityRevokeHelp />

### Exit codes {#exit-codes-authority-revoke}

<AuthorityRevokeExitCodes />

## hortval authority mark-revoked {#authority-mark-revoked}

<AuthorityMarkRevokedHelp />

### Exit codes {#exit-codes-authority-mark-revoked}

<AuthorityMarkRevokedExitCodes />

## hortval diag {#diag}

<DiagHelp />

### Exit codes {#exit-codes-diag}

<DiagExitCodes />

## hortval install {#install}

<InstallHelp />

### Exit codes {#exit-codes-install}

<InstallExitCodes />

## hortval uninstall {#uninstall}

<UninstallHelp />

### Exit codes {#exit-codes-uninstall}

<UninstallExitCodes />

## hortval adcs {#adcs}

<AdcsHelp />

## hortval adcs check {#adcs-check}

<AdcsCheckHelp />

### Exit codes {#exit-codes-adcs-check}

<AdcsCheckExitCodes />

## hortval database {#database}

<DatabaseHelp />

## hortval database check {#database-check}

<DatabaseCheckHelp />

### Exit codes {#exit-codes-database-check}

<DatabaseCheckExitCodes />

## hortval database migrate {#database-migrate}

<DatabaseMigrateHelp />

### Exit codes {#exit-codes-database-migrate}

<DatabaseMigrateExitCodes />

## hortval service {#service}

<ServiceHelp />

## hortval service cancel {#service-cancel}

<ServiceCancelHelp />

### Exit codes {#exit-codes-service-cancel}

<ServiceCancelExitCodes />

## hortval service credentials {#service-credentials}

<ServiceCredentialsHelp />

### Exit codes {#exit-codes-service-credentials}

<ServiceCredentialsExitCodes />

## hortval service eventlog {#service-eventlog}

<ServiceEventlogHelp />

### Exit codes {#exit-codes-service-eventlog}

<ServiceEventlogExitCodes />

## hortval service selftest {#service-selftest}

<ServiceSelftestHelp />

### Exit codes {#exit-codes-service-selftest}

<ServiceSelftestExitCodes />

## hortval service preshutdown {#service-preshutdown}

<ServicePreshutdownHelp />

### Exit codes {#exit-codes-service-preshutdown}

<ServicePreshutdownExitCodes />

## hortval version {#version}

<VersionHelp />

### Exit codes {#exit-codes-version}

<VersionExitCodes />
