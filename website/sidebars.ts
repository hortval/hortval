import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  tutorialSidebar: [
    {
      type: 'category',
      label: 'Introduction',
      items: [
        'intro/what-is-hortval',
        'intro/how-it-works',
        'intro/plans',
        'intro/roadmap',
      ],
    },
    {
      type: 'category',
      label: 'Getting started',
      items: [
        'getting-started/prerequisites',
        'getting-started/installation',
        'getting-started/wizard',
        'getting-started/license',
        'getting-started/minimal-configuration',
        'getting-started/first-certificate',
      ],
    },
    {
      type: 'category',
      label: 'ACME clients',
      items: [
        'clients/certbot',
        'clients/lego',
        'clients/acme-sh',
        'clients/caddy',
      ],
    },
    {
      type: 'category',
      label: 'Configuration',
      items: [
        'configuration/overview',
        {
          type: 'category',
          label: 'Server',
          items: [
            'configuration/server',
            'configuration/tls',
            'configuration/database',
            'configuration/database-tls-postgresql',
            'configuration/database-tls-sqlserver',
            'configuration/workers',
          ],
        },
        {
          type: 'category',
          label: 'Service and licence',
          items: [
            'configuration/service',
            'configuration/license',
          ],
        },
        {
          type: 'category',
          label: 'Certificate authority',
          items: [
            'configuration/authorities',
            'configuration/adcs',
            'configuration/adcs-templates',
          ],
        },
        {
          type: 'category',
          label: 'What may be issued',
          items: [
            'configuration/issuance-policies',
            'configuration/policy-bindings',
            'configuration/dns-profiles',
          ],
        },
        {
          type: 'category',
          label: 'ACME protocol',
          items: [
            'configuration/acme',
            'configuration/renewal-info',
            'configuration/rate-limiting',
          ],
        },
      ],
    },
    {
      type: 'category',
      label: 'Security',
      items: [
        'security/controls',
        'security/certificate-model',
        'security/shared-responsibility',
        'security/hardening',
        'security/host-hardening',
        'security/outbound-connections',
        'security/verifying-binaries',
        'security/dependencies',
        'security/cra-compliance',
        'security/gdpr',
      ],
    },
    {
      type: 'category',
      label: 'Administration',
      items: [
        {
          type: 'category',
          label: 'Running the service',
          items: [
            'administration/start-stop-status',
            'administration/shutdown',
            'administration/uninstall',
          ],
        },
        {
          type: 'category',
          label: 'Troubleshooting',
          items: [
            'administration/diag',
            'administration/authority',
            'administration/database-errors',
            'administration/logging',
            'administration/antivirus-edr',
          ],
        },
        {
          type: 'category',
          label: 'Data and database',
          items: [
            'administration/backup',
            'administration/migrations',
            'administration/schema',
          ],
        },
        {
          type: 'category',
          label: 'Licence',
          items: [
            'administration/cold-start',
            'administration/license-enforcement',
          ],
        },
        'administration/audit',
        'administration/deployment-topology',
      ],
    },
    {
      type: 'category',
      label: 'Reference',
      items: [
        'reference/cli',
        'reference/reference-environment',
        'reference/faq',
        'reference/full-example',
        'reference/standards-compliance',
        'reference/test-coverage',
      ],
    },
    'upgrading',
    'changelog/index',
  ],
};

export default sidebars;
