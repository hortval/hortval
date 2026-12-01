---
sidebar_position: 50
title: "Hardening Active Directory Certificate Services (ADCS)"
sidebar_label: "AD CS hardening guide"
description: "ADCS hardening guide: template hygiene, enrollment permissions, CA flags, strong certificate mapping and auditing, with the ESC paths each control closes."
---

# Hardening Active Directory Certificate Services

A hardening checklist for AD CS, whoever issues certificates through it. It is
grouped by **the control that defeats an attack**, not by attack number; the
ESC numbering (ESC1 to ESC17) follows the *Certified Pre-Owned* research and
its follow-ups, and each section names the paths it closes. Every check uses
built-in tooling: `certutil`, the `ActiveDirectory` and `ADCSAdministration`
PowerShell modules, and the event log. None of it is a guarantee; it reduces
the number of ways a domain account turns into a certificate for a better one.

## Why AD CS is a high-value target

In a domain with AD CS, a certificate with a client-authentication purpose is a
credential: it logs on through Kerberos (PKINIT) and Schannel, it stays valid
for its whole lifetime, it survives a password reset, and it is not subject to
lockout. A template that lets the requester name the subject, or an ACL that
lets the wrong principal edit a template, hands a low-privileged account a
credential for any other account, domain controllers and domain administrators
included. The blast radius of a misconfiguration is the domain, not one bad
certificate.

Two consequences shape everything below: the CA, its templates and the PKI
containers of the configuration partition are Tier-0 objects; and every
certificate whose EKU includes Client Authentication, Smart Card Logon, PKINIT
Client Authentication or Any Purpose, or that has no EKU at all, is a
credential. Who obtains one, with which name, is the question throughout.

## A hardened topology at a glance

The controls in this guide assume a few structural choices. The diagram shows
them: an offline root, issuing CAs split by what they are allowed to mint, the
automated enrollment path confined to a server-authentication-only CA, and
domain controllers that enforce strong certificate mapping.

<svg
  viewBox="0 0 820 410"
  width="100%"
  preserveAspectRatio="xMidYMid meet"
  role="img"
  aria-label="A hardened AD CS topology. An offline root CA issues to two Tier-0 issuing CAs: one for authentication templates, one for server authentication only. Enrollees reach an enrollment service that enrolls against the server-authentication-only CA. The authentication CA can issue logon credentials to domain controllers; the server-authentication CA cannot."
  fontFamily="var(--ifm-font-family-base)"
  style={{display: 'block', maxWidth: '760px', margin: '1.75rem auto'}}
  xmlns="http://www.w3.org/2000/svg"
>
  <title>A hardened AD CS topology</title>
  <defs>
    <marker id="esc-arrow" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto" markerUnits="strokeWidth">
      <path d="M0,0 L7,3 L0,6 Z" fill="var(--ifm-color-emphasis-600)" />
    </marker>
  </defs>

  <rect x="310" y="16" width="200" height="48" rx="8" fill="var(--ifm-background-surface-color)" stroke="var(--ifm-color-emphasis-500)" strokeWidth="1.5" />
  <text x="410" y="37" textAnchor="middle" fontSize="14" fontWeight="600" fill="var(--ifm-font-color-base)">Root CA</text>
  <text x="410" y="53" textAnchor="middle" fontSize="11" fill="var(--ifm-color-emphasis-700)">offline, key in HSM</text>

  <rect x="70" y="100" width="520" height="96" rx="10" fill="none" stroke="var(--ifm-color-emphasis-400)" strokeWidth="1.5" strokeDasharray="5 4" />
  <text x="84" y="120" fontSize="11" fill="var(--ifm-color-emphasis-700)">Issuing CAs, Tier 0</text>

  <rect x="95" y="128" width="210" height="56" rx="8" fill="var(--ifm-background-surface-color)" stroke="var(--ifm-color-emphasis-500)" strokeWidth="1.5" />
  <text x="200" y="152" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--ifm-font-color-base)">Issuing CA</text>
  <text x="200" y="169" textAnchor="middle" fontSize="11" fill="var(--ifm-color-emphasis-700)">authentication templates</text>

  <rect x="355" y="128" width="210" height="56" rx="8" fill="var(--ifm-background-surface-color)" stroke="var(--ifm-color-primary)" strokeWidth="2" />
  <text x="460" y="152" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--ifm-font-color-base)">Issuing CA</text>
  <text x="460" y="169" textAnchor="middle" fontSize="11" fill="var(--ifm-color-primary)">server authentication only</text>

  <rect x="235" y="328" width="250" height="58" rx="8" fill="var(--ifm-background-surface-color)" stroke="var(--ifm-color-emphasis-500)" strokeWidth="1.5" />
  <text x="360" y="354" textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--ifm-font-color-base)">Domain controllers</text>
  <text x="360" y="371" textAnchor="middle" fontSize="11" fill="var(--ifm-color-emphasis-700)">strong cert mapping (KB5014754)</text>

  <rect x="640" y="186" width="152" height="52" rx="8" fill="var(--ifm-background-surface-color)" stroke="var(--ifm-color-emphasis-500)" strokeWidth="1.5" />
  <text x="716" y="208" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--ifm-font-color-base)">Enrollees</text>
  <text x="716" y="224" textAnchor="middle" fontSize="10" fill="var(--ifm-color-emphasis-700)">servers, devices</text>

  <rect x="620" y="300" width="180" height="70" rx="8" fill="var(--ifm-background-surface-color)" stroke="var(--ifm-color-emphasis-500)" strokeWidth="1.5" />
  <text x="710" y="322" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--ifm-font-color-base)">Enrollment service / RA</text>
  <text x="710" y="338" textAnchor="middle" fontSize="10" fill="var(--ifm-color-emphasis-700)">ACME, SCEP, EST, autoenrollment</text>
  <text x="710" y="353" textAnchor="middle" fontSize="10" fill="var(--ifm-color-emphasis-700)">e.g. Hortval, own service account</text>

  <line x1="408" y1="64" x2="210" y2="126" stroke="var(--ifm-color-emphasis-600)" strokeWidth="1.5" markerEnd="url(#esc-arrow)" />
  <line x1="412" y1="64" x2="452" y2="126" stroke="var(--ifm-color-emphasis-600)" strokeWidth="1.5" markerEnd="url(#esc-arrow)" />
  <line x1="716" y1="238" x2="716" y2="298" stroke="var(--ifm-color-emphasis-600)" strokeWidth="1.5" markerEnd="url(#esc-arrow)" />
  <line x1="630" y1="318" x2="560" y2="172" stroke="var(--ifm-color-emphasis-600)" strokeWidth="1.5" markerEnd="url(#esc-arrow)" />
  <text x="612" y="250" textAnchor="start" fontSize="10.5" fill="var(--ifm-color-emphasis-800)">server certs only</text>

  <line x1="200" y1="184" x2="318" y2="326" stroke="var(--ifm-color-emphasis-500)" strokeWidth="1.5" strokeDasharray="4 4" markerEnd="url(#esc-arrow)" />
  <text x="250" y="250" textAnchor="end" fontSize="10.5" fill="var(--ifm-color-emphasis-800)">logon credential</text>

  <line x1="460" y1="184" x2="408" y2="326" stroke="var(--ifm-color-emphasis-500)" strokeWidth="1.5" strokeDasharray="4 4" markerEnd="url(#esc-arrow)" />
  <text x="470" y="250" textAnchor="start" fontSize="10.5" fill="var(--ifm-color-emphasis-800)">not a credential</text>
</svg>

Read it alongside the sections below. The offline root and the split issuing CAs
are *Isolate and tier the CA*. The enrollment ACLs on each CA and its templates
are *Enrollment and object permissions*. The settings that apply CA-wide to every
issuing CA, the SAN flag off, encrypted RPC, role separation and auditing on, are
*CA configuration flags* and *Audit and detection*. Strong certificate mapping on
the controllers is in *CA configuration flags* as well.

## Isolate and tier the CA

Limits ESC5, ESC7, ESC12 and plain host compromise.

- **Dedicated hosts.** An issuing CA runs alone: no other role, no shared IIS
  application, no management or backup agent that is not itself operated at
  Tier 0. A local administrator of the host controls the CA key, so the local
  `Administrators` group holds your Tier-0 administrators and nothing else.
- **A dedicated issuing CA for automated enrollment.** An enrollment path that
  is automated and reachable on the network (autoenrollment, SCEP/NDES, EST,
  ACME) is best served by its own issuing CA that publishes
  server-authentication templates only. The template surface of that CA then
  excludes every authentication-capable template, so the path cannot mint a
  logon credential whatever its clients ask for, and a certificate manager of
  that CA manages server certificates only. Weigh it against the cost of operating another subordinate CA;
  where that cost is too high, one locked-down template (server authentication
  only, *Enroll* for the requesting accounts alone) is the minimum.
- **Offline root.** The root CA stays powered off between operations, its key in
  an HSM or at least never exported. Only issuing CAs are online.
- **Logon restrictions.** Apply *Deny log on locally*, *Deny log on through
  Remote Desktop Services* and *Deny log on as a batch job* by Group Policy to
  every principal that is not Tier 0. Administer from a privileged access
  workstation.
- **Network exposure.** Enrollment interfaces (RPC/DCOM, and HTTP(S) where web
  enrollment exists) are reachable only from networks that enroll; management
  ports only from the administration network.
- **Patch level.** Keep the CA and the domain controllers current. ESC9, ESC10,
  ESC15 and ESC16 are closed by an update **and** a setting; the sections below
  give the setting.
- **Key storage.** The CA key lives in an HSM or a key storage provider that
  requires an operator to authenticate. A provider whose authentication secret
  sits in the registry protects the key from extraction, not from use by anyone
  with a shell on the host (ESC12).

## Template hygiene

Closes ESC1, ESC2, ESC3, ESC15 and ESC17. Most findings live here.

### Publish only what is enrolled

A template is enrollable only once a CA publishes it. List what each CA
publishes, and the full definition of every template in the forest. The
`certutil` commands of this page that read or change the CA run on the CA itself.
Those that only read it also run from another machine with
`-config "<CA host>\<CA name>"`, as in `certutil -config "PKI\LAB-RootCA" -catemplates`.

```
certutil -catemplates
certutil -v -dstemplate
```

Unpublish every template nothing enrolls. The defaults published on an
Enterprise CA (`Administrator`, `EFS`, `EFSRecovery`, `User`, `WebServer`,
`Machine`, `SubCA`, `DomainController`, and so on) are the first candidates.
`SubCA` must not stay published on a CA that does not issue subordinate CA
certificates: with it, anyone who obtains the Certificate Manager role approves
a pending request for a CA certificate.

```
certutil -setcatemplates -SubCA
```

or, with the `ADCSAdministration` module on the CA host:

```powershell
Remove-CATemplate -Name SubCA -Force
```

### The ESC1 shape

A template is an ESC1 path when all five conditions hold:

1. *Enroll* is granted to a broad principal: `Domain Users`, `Domain Computers`,
   `Authenticated Users`, or a group that contains them.
2. The subject comes from the request: *Supply in the request*, which is
   `CT_FLAG_ENROLLEE_SUPPLIES_SUBJECT` (bit `0x1`) in
   `msPKI-Certificate-Name-Flag`.
3. The EKU authenticates: Client Authentication, Smart Card Logon, PKINIT Client
   Authentication, Any Purpose, or no EKU (the last two are ESC2).
4. No CA certificate manager approval: `CT_FLAG_PEND_ALL_REQUESTS` (bit `0x2`)
   is absent from `msPKI-Enrollment-Flag`.
5. No authorized signature is required: `msPKI-RA-Signature` is `0`.

Breaking any one condition closes the path. When the certificate authenticates
an account, break the second: build the subject from Active Directory. When the
subject must come from the request (server certificates for names that are not
computer objects), the template carries no authentication EKU, and *Enroll* goes
to the accounts that request, not to everyone: a *Supply in the request*
template with Server Authentication and *Enroll* for `Domain Users` lets any
user obtain a certificate for any internal host name (ESC17).

Where approval is the control, it is skipped on re-enrollment when
*Reenrollment requires: Valid existing certificate* is set
(`CT_FLAG_PREVIOUS_APPROVAL_VALIDATE_REENROLLMENT`); keep *Same criteria as for
enrollment*.

Find the templates whose subject comes from the request, then cross the result
with the published list above and with the ACLs of the next section:

```powershell
$cfg = (Get-ADRootDSE).configurationNamingContext
$base = "CN=Certificate Templates,CN=Public Key Services,CN=Services,$cfg"
Get-ADObject -SearchBase $base -SearchScope OneLevel `
  -LDAPFilter "(msPKI-Certificate-Name-Flag:1.2.840.113556.1.4.803:=1)" `
  -Properties pKIExtendedKeyUsage, msPKI-Certificate-Application-Policy,
              msPKI-Enrollment-Flag, msPKI-RA-Signature, msPKI-Template-Schema-Version |
  Select-Object Name, pKIExtendedKeyUsage, msPKI-Enrollment-Flag,
                msPKI-RA-Signature, msPKI-Template-Schema-Version
```

### Dangerous purposes

- **Any Purpose** (`2.5.29.37.0`) and **no EKU**: valid for everything, client
  authentication included (ESC2). Only a subordinate CA template needs either.
- **Certificate Request Agent** (`1.3.6.1.4.1.311.20.2.1`): its holder enrolls
  on behalf of other users on every template that requires an agent signature
  (ESC3). Grant *Enroll* on the agent template to a named group of registration
  officers, require manager approval on it, and restrict the agents on the CA
  (*CA properties → Enrollment Agents*) to the templates and target principals
  they serve. Templates with `msPKI-RA-Signature` at `1` or more are the
  targets: they carry the one EKU they need.
- **Client Authentication on a server template** turns every server certificate
  into a credential for the machine account, or for whatever name the requester
  supplied. A server template carries Server Authentication only.

### Version 1 templates

A schema version 1 template has no `msPKI-Certificate-Application-Policy`
attribute, and an unpatched CA honours an *Application Policies* extension
supplied in the CSR for it: a Server Authentication template with *Supply in
the request* becomes a Client Authentication one (ESC15, CVE-2024-49019).
Install the update and keep the structural fix: duplicate the version 1
templates you need into version 2 or later, unpublish the originals,
`WebServer` first, and never widen *Enroll* on a version 1 template.
`msPKI-Template-Schema-Version` in the query above shows the version.

## Enrollment and object permissions

Closes ESC4, ESC5 and ESC7, and removes the second half of ESC9, ESC10 and
ESC14.

### Template ACLs (ESC4)

Full Control, Write, WriteDacl and WriteOwner on a template object each equal
control of the template: the holder reshapes it into the ESC1 shape, enrolls,
and restores it. These rights belong to `Domain Admins`, `Enterprise Admins`
and one named PKI administration group. `Authenticated Users` holds *Read*, and
*Enroll* or *Autoenroll* only where the template is meant for everyone.

```powershell
$cfg = (Get-ADRootDSE).configurationNamingContext
$base = "CN=Certificate Templates,CN=Public Key Services,CN=Services,$cfg"
foreach ($t in Get-ADObject -SearchBase $base -SearchScope OneLevel -Filter *) {
  (Get-Acl -Path "AD:\$($t.DistinguishedName)").Access |
    Where-Object { $_.ActiveDirectoryRights -match 'GenericAll|GenericWrite|WriteDacl|WriteOwner|WriteProperty' } |
    ForEach-Object { "{0}`t{1}`t{2}" -f $t.Name, $_.IdentityReference, $_.ActiveDirectoryRights }
}
```

Every identity in the output outside the three groups above is a finding.

### PKI containers and CA objects (ESC5)

Write access on any of these equals control of the CA:

- the **computer object of the CA host**: resource-based delegation or shadow
  credentials on it are a host compromise;
- `CN=Public Key Services,CN=Services,CN=Configuration,…` and its children
  `Certification Authorities`, `Enrollment Services` (whose
  `certificateTemplates` attribute is the published list), `Certificate
  Templates`, `AIA`, `CDP` and `OID`;
- **`NTAuthCertificates`**: a CA certificate added there is trusted for domain
  logon. List it with `certutil -enterprise -store NTAuth` and account
  for every entry.

Run the same `Get-Acl` review on these containers. Write rights outside
`Enterprise Admins`, the forest root `Domain Admins` and the system itself are
findings.

### CA roles (ESC7)

*Manage CA* changes the CA configuration remotely (the flags of the next
section included), adds certificate managers and publishes templates. *Issue
and Manage Certificates* approves pending requests and revokes. A principal with
the first grants itself the second, requests from an approval-gated template or
from `SubCA`, and approves. Both roles belong to a named Tier-0 PKI group: not
to help desk groups, service accounts or `Domain Users`. Review them on *CA
properties → Security*, and scope each certificate manager on *Certificate
Managers* to the templates and principals they manage.

Role separation blocks any principal holding more than one role from every CA
function:

```
certutil -setreg CA\RoleSeparationEnabled 1
net stop certsvc && net start certsvc
```

Test it first: every account that currently holds two roles, local
administrators of the host included, loses both.

### Least privilege for every enrollee

Grant *Enroll* per template to a named group. A service account, and in
particular a registration-authority or bridge account that requests
certificates for others, holds *Read* and *Enroll* on its one dedicated
template, and on the CA holds *Read* and *Request Certificates*, plus *Issue and
Manage Certificates* only if it must revoke. Unrestricted, that last role
covers every certificate the CA has issued, not only the ones this account
requested: on *CA properties → Certificate Managers*, restrict the account to
its one template. A CA that issues server certificates only bounds it a second
time (see [Isolate and tier the CA](#isolate-and-tier-the-ca)). Requesting certificates is
not an administrative role, so such an account still holds a single role under
role separation (see [CA roles](#ca-roles-esc7)). It never holds *Manage CA*,
never holds write on a template, and never autoenrolls.

### Account attributes and explicit mappings (ESC9, ESC10, ESC14)

The second half of the weak-mapping attacks is write access on another
account's `userPrincipalName`, `dNSHostName` or `altSecurityIdentities`. Review
the delegations that grant these writes; help desk delegations are the usual
source. In `altSecurityIdentities`, use only the strong formats
(`X509IssuerSerialNumber`, `X509SKI`, `X509SHA1PublicKey`); the weak ones
(`X509IssuerSubject`, `X509SubjectOnly`, `X509RFC822`) are refused once the
domain controllers enforce strong mapping.

## CA configuration flags

Each check reads a value with `certutil -getreg`; each fix writes it with
`certutil -setreg` and takes effect after `net stop certsvc && net start certsvc`.

### No SAN from request attributes (ESC6)

```
certutil -getreg policy\EditFlags
```

`EDITF_ATTRIBUTESUBJECTALTNAME2` must not appear in the decoded flags. With it,
every enrollee adds any SAN, a UPN included, to any certificate the CA issues,
whatever the template says. If it is set:

```
certutil -setreg policy\EditFlags -EDITF_ATTRIBUTESUBJECTALTNAME2
```

Domain controllers that enforce strong mapping refuse a certificate whose
embedded SID does not match the account its SAN names, which limits what the
flag yields for logon. It still yields certificates with arbitrary names for
everything else, so it stays off.

### Encrypted RPC enrollment (ESC11)

```
certutil -getreg CA\InterfaceFlags
```

`IF_ENFORCEENCRYPTICERTREQUEST` must be present; without it the RPC enrollment
interface accepts a relayed NTLM authentication. If it is missing:

```
certutil -setreg CA\InterfaceFlags +IF_ENFORCEENCRYPTICERTREQUEST
```

### Web endpoints and NTLM relay (ESC8)

The web enrollment pages (`/certsrv`), the Certificate Enrollment Web Service,
the Certificate Enrollment Policy Web Service and NDES accept NTLM over HTTP by
default. A machine account's NTLM authentication relayed to one of them returns
a certificate for that machine, a domain controller's included. In order of
preference:

1. **Remove what is not used.** For the web enrollment pages:

   ```powershell
   Uninstall-AdcsWebEnrollment -Force
   Uninstall-WindowsFeature ADCS-Web-Enrollment
   ```

   The same pair exists for the other roles (`Uninstall-AdcsEnrollmentWebService`
   with `ADCS-Enroll-Web-Svc`, `Uninstall-AdcsEnrollmentPolicyWebService` with
   `ADCS-Enroll-Web-Pol`, `Uninstall-AdcsNetworkDeviceEnrollmentService` with
   `ADCS-Device-Enrollment`).

2. **Otherwise, on each remaining IIS application:** require SSL, set Windows
   Authentication *Extended Protection* to *Required*, and remove `NTLM` from
   the providers so that only `Negotiate:Kerberos` remains wherever clients
   speak Kerberos. For the web enrollment pages:

   ```powershell
   Import-Module WebAdministration
   $app = 'IIS:\Sites\Default Web Site\CertSrv'
   Set-WebConfigurationProperty -PSPath $app -Filter 'system.webServer/security/access' -Name sslFlags -Value 'Ssl'
   Set-WebConfigurationProperty -PSPath $app -Filter 'system.webServer/security/authentication/windowsAuthentication/extendedProtection' -Name tokenChecking -Value 'Require'
   ```

   Channel binding is checked against the TLS session the client opened: a
   TLS-terminating load balancer or reverse proxy in front of these endpoints
   breaks it. The endpoints terminate their own TLS.

3. **Deny inbound NTLM on the CA host** by Group Policy (*Network security:
   Restrict NTLM: Incoming NTLM traffic* set to *Deny all accounts*) once NTLM
   auditing shows that nothing legitimate still uses it.

### Strong certificate mapping (ESC9, ESC10, ESC16)

Strong mapping relies on the requester's SID, which the CA embeds in each
certificate in the security extension `1.3.6.1.4.1.311.25.2`. Three places
switch it off, and all three are checked.

**On the CA** (ESC16), the extension must not be in the disabled list:

```
certutil -getreg policy\DisableExtensionList
```

If `1.3.6.1.4.1.311.25.2` is listed:

```
certutil -setreg policy\DisableExtensionList -1.3.6.1.4.1.311.25.2
```

**On each template** (ESC9), `CT_FLAG_NO_SECURITY_EXTENSION` (`0x80000` in
`msPKI-Enrollment-Flag`) suppresses the extension. No template carries it:

```powershell
$cfg = (Get-ADRootDSE).configurationNamingContext
Get-ADObject -SearchBase "CN=Certificate Templates,CN=Public Key Services,CN=Services,$cfg" `
  -LDAPFilter "(msPKI-Enrollment-Flag:1.2.840.113556.1.4.803:=524288)" | Select-Object Name
```

**On each domain controller** (ESC10), the KDC runs in Full Enforcement and
Schannel keeps its default mapping methods. A missing value means the default:

```powershell
Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Services\Kdc' -Name StrongCertificateBindingEnforcement -ErrorAction SilentlyContinue
Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\SecurityProviders\SCHANNEL' -Name CertificateMappingMethods -ErrorAction SilentlyContinue
```

`StrongCertificateBindingEnforcement` is `2` (Full Enforcement) or absent on
current domain controllers; `0` disables the check. `CertificateMappingMethods`
is `0x18` or absent; a value that includes `0x4` re-enables UPN mapping, the
Schannel variant of ESC10.

### OID-to-group links (ESC13)

An issuance policy OID object linked to a group through `msDS-OIDToGroupLink`
grants that group's membership at logon to any certificate that carries the
policy and an authentication EKU. Enumerate every link:

```powershell
$cfg = (Get-ADRootDSE).configurationNamingContext
Get-ADObject -SearchBase "CN=OID,CN=Public Key Services,CN=Services,$cfg" `
  -LDAPFilter "(msDS-OIDToGroupLink=*)" `
  -Properties DisplayName, msPKI-Cert-Template-OID, msDS-OIDToGroupLink
```

For each link, find the templates that carry the policy
(`-LDAPFilter "(msPKI-Certificate-Policy=<oid>)"` on the templates container)
and hold them to the strictest shape: subject from Active Directory, *Enroll*
to a named group, manager approval. Remove every link nobody can account for.

## Audit and detection

### Turn CA auditing on

Both switches are required: the audit policy on the host, and the audit filter
on the CA.

```
auditpol /set /subcategory:"Certification Services" /success:enable /failure:enable
certutil -setreg CA\AuditFilter 127
net stop certsvc && net start certsvc
```

`127` enables all seven categories, the equivalent of every box on *CA
properties → Auditing*. Forward the CA's Security log off the host.

### Event IDs that matter

| Event | Meaning | Watch for |
|---|---|---|
| 4886 | Certificate request received | `Attributes` containing `SAN:` (a SAN supplied outside the CSR, the ESC6 pattern); a machine account requesting a user template |
| 4887 | Request approved, certificate issued | a UPN in `Subject` that does not belong to `Requester`; issuance from an agent template or from `SubCA`; a burst of issuances for one requester |
| 4888 | Request denied | repeated denials from one account: template probing |
| 4876 | CA backup started | a copy of the CA key leaves the host |
| 4882 | CA security permissions changed | *Manage CA* or *Issue and Manage Certificates* changed hands |
| 4885 | Audit filter changed | someone lowering the audit |
| 4890 | Certificate manager settings changed | any occurrence |
| 4891 | CA configuration entry changed | `EditFlags`, `InterfaceFlags`, `DisableExtensionList` and the rest of the CA registry |
| 4896 | Rows deleted from the CA database | cleanup after a misissuance |
| 4898 | CA loaded a template | a name that is not in the published baseline |
| 4899 | Template updated | diff the template against the baseline |
| 4900 | Template security updated | any occurrence |

The CA database answers the same questions after the fact. Every certificate
ever issued from the enrollment agent template:

```
certutil -view -restrict "CertificateTemplate=EnrollmentAgent,Disposition=20" -out "RequestID,RequesterName,CommonName,NotAfter"
```

### On the domain controllers

- **4768** (Kerberos TGT requested) with a *Pre-Authentication Type* of 15, 16
  or 17 is a certificate logon, and the event carries the certificate's issuer,
  serial number and thumbprint. Alert on certificate logons for accounts that
  never use certificates; correlate serial numbers with 4887 on the CA.
- **Kerberos-Key-Distribution-Center events 39, 40 and 41** (System log): a
  certificate that cannot be strongly mapped, a certificate issued before its
  account existed, a SID in the certificate that does not match the account.
  Under Full Enforcement each is a refused logon: a legacy certificate to
  reissue, or an attack.
- **5136** (directory service object modified), with a SACL on
  `CN=Public Key Services` and its children, records who edited a template, an
  ACL or an OID object, independently of the CA's own auditing.

### Baseline and drift

Export the templates, the published list and the CA configuration on a
schedule, and diff against the approved baseline:

```
certutil -v -dstemplate
certutil -catemplates
certutil -getreg CA
certutil -getreg policy
```

Add the `Get-Acl` output of the previous sections. Every difference is a change
ticket or an incident. Finally, enumerate as an attacker does: run the
open-source tools that list ESC conditions from an ordinary domain account. A
clean run after each change is the acceptance test for this page.

## Operational hygiene

- **Validity.** Short validity bounds the damage of a certificate you have not
  yet found. The CA caps every template at its own maximum; set it to the
  longest validity any template legitimately needs, and set each template well
  below it, 30 to 90 days for server certificates that renew automatically:

  ```
  certutil -setreg CA\ValidityPeriodUnits 1
  certutil -setreg CA\ValidityPeriod "Years"
  ```

- **Reachable revocation.** Revocation is the only way to cancel an issued
  certificate, and it takes effect for a client only when that client's cached
  CRL expires. Size the base and delta CRL periods accordingly, publish to a
  CDP and an OCSP responder that every validating network reaches, and monitor
  CRL expiry: an expired CRL either fails logons or is ignored, depending on the
  application. Test a leaf certificate end to end:

  ```
  certutil -verify -urlfetch <certificate.cer>
  ```

- **CA key.** The key never leaves the HSM in clear. Backups are encrypted,
  stored offline, and every backup appears as event 4876. Renew the CA
  certificate with a new key at the end of its life or on any suspicion of
  compromise.
- **Recurring review.** On a fixed schedule, review who holds *Manage CA*,
  *Issue and Manage Certificates* and the enrollment agent restrictions, the
  published templates and their ACLs, the OID-to-group links, and the registry
  values of the previous section. Put the queries of this page in one script
  and keep its output with the change records.
- **Decommission cleanly.** Unpublish a template when its use ends; when it is
  removed for cause, revoke the certificates it issued.

## Where an ACME registration authority fits

An ACME registration authority in front of AD CS enrolls under one service
account, against one template chosen by configuration, and refuses before
anything reaches the CA what ACME cannot prove: SAN types other than DNS names,
a UPN or any `otherName`, a Subject beyond a validated CN, an EKU other than
Server Authentication, a client-chosen template. That narrows what an ACME
client obtains to control of a DNS name. It does not change what the CA issues
for its other templates, who holds *Manage CA*, or whether the domain
controllers enforce strong mapping: every section above still applies, and the
template behind the registration authority is one more template to review,
with *Enroll* for the service account only, Server Authentication only and a
short validity.

### What an unattended path leaves open

A registration authority that issues without an operator cannot meet every
recommendation above. On its template, three of the five conditions of
[the ESC1 shape](#the-esc1-shape) stay open by necessity:

- **The subject comes from the request.** The names are those of the hosts the
  clients serve, not of the account that enrolls, so *Supply in the request*
  stays set.
- **No certificate manager approval.** A path meant to renew certificates
  without an operator cannot wait for one.
- **No authorized signature.**

The two remaining conditions therefore carry the whole template, and neither
tolerates an exception: *Enroll* for the service account alone, and Server
Authentication as the only EKU. Add a schema version 2 or later template on a
patched CA (ESC15).

Two consequences follow, and both are accepted risks to write down:

- **The service account concentrates the right to name.** Whoever controls it,
  or the host it runs on, obtains a server certificate for any name the
  template allows: a web server certificate, not a logon credential, which
  lets its holder pass for the named server. Give the host no other role, run
  the service under a group managed service account, and alert on any
  certificate issued on that template that the registration authority did not
  record.
- **Revocation needs a CA role.** If the registration authority revokes, its
  account holds *Issue and Manage Certificates* on the CA. Restrict it to its
  own template (*CA properties → Certificate Managers*); unrestricted, it
  revokes any certificate of that CA.

Hortval is such a registration authority. It sends the names in the CSR and
never as request attributes, so `EDITF_ATTRIBUTESUBJECTALTNAME2` stays off, and
it enrolls with `IF_ENFORCEENCRYPTICERTREQUEST` set on the CA. Three pages
describe where its boundary lies: the
[certificate security model](./certificate-model.md) covers ESC1 to ESC17 one
by one, with what the service enforces and what stays on the CA; the
[shared-responsibility map](./shared-responsibility.md) lists what remains yours to confirm
with your PKI team; [Hardening the Hortval server](./host-hardening.md) gives
the target architecture of its host and its place in a tiered Active
Directory.

## References

Microsoft's own guidance behind the settings above:

- [Securing PKI: Technical Controls for Securing PKI](https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2012-r2-and-2012/dn786426%28v=ws.11%29): CA roles, dedicated hosts, the `EDITF_ATTRIBUTESUBJECTALTNAME2` flag.
- [Secure, Delegate, and Audit AD CS Administration](https://learn.microsoft.com/en-us/windows-server/identity/ad-cs/secure-delegate-audit-certification-authority): role separation, enrollment agents, template review, auditing.
- [Audit Certification Services](https://learn.microsoft.com/en-us/windows/security/threat-protection/auditing/audit-certification-services): the Certification Services audit subcategory and its event IDs.
- [KB5014754: Certificate-based authentication changes on Windows domain controllers](https://support.microsoft.com/en-us/topic/kb5014754-certificate-based-authentication-changes-on-windows-domain-controllers-ad2c23b0-15d8-4340-a468-4d4f3b188f16): the security extension, strong mapping, and `StrongCertificateBindingEnforcement`.
- [Certificate security posture assessments](https://learn.microsoft.com/en-us/defender-for-identity/security-posture-assessments/certificates): Microsoft Defender for Identity's AD CS misconfiguration checks.
