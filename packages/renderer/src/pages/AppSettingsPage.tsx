import { Box, Text, Button, Heading } from 'grommet';
import { SchemaForm } from '@greenroom-robotics/alpha.schema-form';
import { useConfig } from '../hooks/useConfig';
import { useAsyncFn } from 'react-use';
import type { RJSFSchema } from '@greenroom-robotics/alpha.schema-form';
import type { ApplicationInstance, LaunchpadConfig } from '@app/shared';
import { CollapsiblePanel } from '@greenroom-robotics/alpha.ui/build/components';

interface ExtendedRJSFSchema extends RJSFSchema {
  enumNames?: string[];
  properties?: Record<string, ExtendedRJSFSchema>;
  items?: ExtendedRJSFSchema;
}

const applicationConfigSchema: ExtendedRJSFSchema = {
  type: 'object',
  properties: {
    applications: {
      type: 'array',
      title: 'Application',
      items: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            title: 'ID',
            description: 'Unique identifier for this application instance',
          },
          name: {
            type: 'string',
            title: 'Display Name',
            description: 'Name to show in the launcher',
          },
          vesselName: {
            type: 'string',
            title: 'Vessel Name',
            description: 'Optional vessel name associated with this application',
          },
          type: {
            type: 'string',
            title: 'Application Type',
            enum: ['gama', 'lookout', 'marops', 'missim'],
            enumNames: ['GAMA', 'Lookout+', 'MarOps', 'MIS-SIM'],
          },
          url: {
            type: 'string',
            format: 'uri',
            title: 'URL',
            description: 'Full URL including protocol and port (e.g., http://localhost:3000)',
          },
          description: {
            type: 'string',
            title: 'Description',
            description: 'Optional description for this instance',
          },
          enabled: {
            type: 'boolean',
            title: 'Enabled',
            default: true,
            description: 'Whether this application should be shown in the launcher',
          },
        },
        required: ['id', 'name', 'type', 'url'],
      },
    },
  },
  required: ['applications'],
};

export const AppSettingsPage = () => {
  const {
    applications,
    discoveredApplications,
    updateApplications,
    updateConfig,
    exportApplications,
    importApplications,
  } = useConfig();

  // Use useAsyncFn for form submission with built-in loading/error states
  const [submitState, handleSubmit] = useAsyncFn(
    async (data: LaunchpadConfig | undefined) => {
      if (!data) return;
      await updateConfig.mutateAsync(data);
    },
    [updateConfig]
  );

  const [exportState, handleExport] = useAsyncFn(async () => {
    return exportApplications.mutateAsync();
  }, [exportApplications]);

  const [importState, handleImport] = useAsyncFn(async () => {
    return importApplications.mutateAsync();
  }, [importApplications]);

  // Add a discovered service to the configured applications
  const handleAddDiscovered = async (discovered: ApplicationInstance) => {
    const currentApps = applications.data || [];
    // Check if already exists by URL
    if (currentApps.some((app) => app.url.toLowerCase() === discovered.url.toLowerCase())) {
      return; // Already configured
    }
    // Use discovered vesselName, or fall back to the display name
    const vesselName = discovered.vesselName || discovered.name;
    const newApp: ApplicationInstance = {
      id: discovered.id.replace('discovered-', ''),
      name: discovered.name,
      type: discovered.type,
      url: discovered.url,
      description: discovered.description,
      enabled: true,
      vesselName,
    };
    await updateApplications.mutateAsync([...currentApps, newApp]);
  };

  // Check if a discovered service is already configured
  const isAlreadyConfigured = (discovered: ApplicationInstance) =>
    (applications.data || []).some((app) => app.url.toLowerCase() === discovered.url.toLowerCase());

  if (applications.isLoading) {
    return (
      <Box align="center" justify="center" fill>
        <Text>Loading configuration...</Text>
      </Box>
    );
  }

  if (applications.error) {
    return (
      <Box align="center" justify="center" fill>
        <Text color="status-error">Error: {applications.error.message}</Text>
      </Box>
    );
  }

  const currentConfig = { applications: applications.data || [] };
  const { loading: isSaving, error: submitError, value: savedConfig } = submitState;

  return (
    <CollapsiblePanel label="Application Settings" defaultOpen>
      <Heading margin={{ top: 'none', bottom: 'small' }} level={4}>
        Auto-Discovered
      </Heading>
      <Text>
        Greenroom apps on your LAN will be auto-discovered and appear here. If they are not on the
        LAN, you'll need to add them manually below.
      </Text>
      <br />

      {(discoveredApplications.data || []).length === 0 ? (
        <Box pad="medium" background="background-contrast" round="small">
          <Text color="text-weak" textAlign="center">
            No services discovered. Ensure target hosts have Avahi configured.
          </Text>
        </Box>
      ) : (
        <Box gap="small">
          {(discoveredApplications.data || []).map((discovered) => {
            const configured = isAlreadyConfigured(discovered);
            return (
              <Box key={discovered.id} background="background" pad="small" border>
                <Box direction="row" justify="between" align="center">
                  <Box>
                    <Box direction="row" gap="small" align="center">
                      <Text weight="bold">{discovered.name}</Text>
                      <Text size="xsmall" color="text-weak">
                        {discovered.type.toUpperCase()}
                      </Text>
                      {configured && (
                        <Text size="xsmall" color="green">
                          CONFIGURED BELOW
                        </Text>
                      )}
                    </Box>
                    <Box direction="row" gap="small">
                      <Text size="small" color="text-weak">
                        {discovered.url}
                      </Text>
                      {discovered.vesselName && (
                        <Text size="small" color="text-weak">
                          | Vessel: {discovered?.vesselName}
                        </Text>
                      )}
                    </Box>
                  </Box>
                  {!configured && (
                    <Button
                      icon={<Text size="large">+</Text>}
                      size="small"
                      primary
                      onClick={() => handleAddDiscovered(discovered)}
                      label="Add Application"
                      color="brand"
                    />
                  )}
                </Box>
              </Box>
            );
          })}
        </Box>
      )}

      <Box direction="row" justify="between" align="center" margin={{ top: 'medium' }}>
        <Heading margin={{ bottom: 'small' }} level={4}>
          App Configuration Details
        </Heading>
        <Box direction="row" gap="small">
          <Button
            label="Import…"
            onClick={handleImport}
            disabled={isSaving || exportState.loading || importState.loading}
          />
          <Button
            label="Export…"
            onClick={handleExport}
            disabled={isSaving || exportState.loading || importState.loading}
          />
        </Box>
      </Box>
      <Text>Manually specify the Greenroom app type and host.</Text>
      <br />

      {exportState.value?.status === 'success' && !exportState.loading && (
        <Box pad="small" background="green" margin={{ bottom: 'small' }}>
          <Text>Exported to {exportState.value.path}</Text>
        </Box>
      )}
      {exportState.value?.status === 'error' && !exportState.loading && (
        <Box pad="small" background="status-error" margin={{ bottom: 'small' }}>
          <Text weight="bold">Export failed:</Text>
          {exportState.value.errors.map((error, index) => (
            <Text key={index}>• {error}</Text>
          ))}
        </Box>
      )}
      {exportState.error && (
        <Box pad="small" background="status-error" margin={{ bottom: 'small' }}>
          <Text>Error exporting: {exportState.error.message}</Text>
        </Box>
      )}

      {importState.value?.status === 'success' && !importState.loading && (
        <Box pad="small" background="green" margin={{ bottom: 'small' }}>
          <Text>Imported {importState.value.applications.length} application(s) successfully!</Text>
        </Box>
      )}
      {importState.value?.status === 'error' && !importState.loading && (
        <Box pad="small" background="status-error" margin={{ bottom: 'small' }}>
          <Text weight="bold">Import failed:</Text>
          {importState.value.errors.map((error, index) => (
            <Text key={index}>• {error}</Text>
          ))}
        </Box>
      )}
      {importState.error && (
        <Box pad="small" background="status-error" margin={{ bottom: 'small' }}>
          <Text>Error importing: {importState.error.message}</Text>
        </Box>
      )}

      {/* Show save status */}
      {isSaving && (
        <Box pad="small" background="status-unknown" margin={{ bottom: 'small' }}>
          <Text>Saving configuration...</Text>
        </Box>
      )}
      {submitError && (
        <Box pad="small" background="status-error" margin={{ bottom: 'small' }}>
          <Text>Error saving: {submitError.message}</Text>
        </Box>
      )}
      {savedConfig && !isSaving && !submitError && (
        <Box pad="small" background="green" margin={{ bottom: 'small' }}>
          <Text>Configuration saved successfully!</Text>
        </Box>
      )}

      <SchemaForm
        schema={applicationConfigSchema}
        uiSchema={{
          applications: {
            items: {
              'ui:options': {
                numColumns: 3,
                defaultCollapsed: true,
                titleFieldPath: 'id',
              },
            },
          },
        }}
        formData={currentConfig}
        onSubmit={handleSubmit}
        disabled={isSaving}
      />
    </CollapsiblePanel>
  );
};
