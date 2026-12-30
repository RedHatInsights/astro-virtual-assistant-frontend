import { createClientStateManager } from '@redhat-cloud-services/ai-client-state';
import { MASClient } from '@redhat-cloud-services/mas-client';
import useChrome from '@redhat-cloud-services/frontend-components/useChrome';
import React, { useEffect, useMemo, useState } from 'react';
import { useFlag } from '@unleash/proxy-client-react';

import { Models, StateManagerConfiguration, UseManagerHook } from './types';
import { MAS_ENABLED_FLAG } from './flags';
import { createMasFetch } from './masAuthFetch';
import MASFooter from '../Components/MASClient/MASFooter';
import MASMessageEntry from '../Components/MASClient/MASMessageEntry';
import { WidgetInteractionController } from '../Components/MASClient/widgetInteractions';
import { WidgetRefCache } from '../Components/MASClient/widgetRefs';

const STAGE_MAS_BLUEPRINT_ID = '8586bdba-b7b6-45b5-bed8-55eccea43879';
// A non-staging backend's blueprint doesn't exist in the staging DB — override its id with
// USE_LOCAL_MAS_BLUEPRINT_ID=<id> npm run start.
const MAS_BLUEPRINT_ID = process.env.USE_LOCAL_MAS_BLUEPRINT_ID || STAGE_MAS_BLUEPRINT_ID;

export function useMasAuthenticated() {
  const flagEnabled = useFlag(MAS_ENABLED_FLAG);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const chrome = useChrome();

  async function handleMasSetup() {
    if (!flagEnabled) {
      setIsAuthenticated(false);
      setLoading(false);
      return;
    }
    try {
      const user = await chrome.auth.getUser();
      if (user) {
        setIsAuthenticated(true);
      } else {
        setIsAuthenticated(false);
      }
    } catch (error) {
      setIsAuthenticated(false);
      console.error('Failed to check MAS chatbot auth', error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    handleMasSetup();
  }, [chrome.auth.token, flagEnabled]);

  return {
    loading,
    isAuthenticated,
  };
}

function useMasClient(): UseManagerHook {
  const { loading, isAuthenticated } = useMasAuthenticated();
  // USE_LOCAL_MAS_BASE_URL=<url> npm run start points directly at any reachable backend
  // (e.g. a preview environment) — takes priority over USE_LOCAL_MAS, which instead
  // routes through fec.config.js's local proxy (see getRoutes()) to 127.0.0.1:8081, e.g.
  // the mock server at ai-web-clients/apps/client-integration-tests/mas-mock-server.js.
  const baseUrl =
    process.env.USE_LOCAL_MAS_BASE_URL ||
    (process.env.USE_LOCAL_MAS ? '/api/mas' : 'https://mash-001-stage.apps.ext-waf.spoke.preprod.us-east-1.aws.paas.redhat.com');
  const chrome = useChrome();

  const manager = useMemo(() => {
    const client = new MASClient({
      baseUrl,
      blueprintId: MAS_BLUEPRINT_ID,
      // Adds the bearer token and keeps the mid-session token refresh monitor
      // in step with the session (starts after a successful submit or when a
      // running conversation is reopened).
      fetchFunction: createMasFetch({ baseUrl, chrome }),
    });
    const stateManager = createClientStateManager(client);
    const interactions = new WidgetInteractionController(client);
    const widgetRefs = new WidgetRefCache(client);
    const MessageEntry: typeof MASMessageEntry = (props) => React.createElement(MASMessageEntry, { ...props, interactions, widgetRefs });

    const configuration: StateManagerConfiguration<MASClient> = {
      model: Models.MAS,
      historyManagement: true,
      streamMessages: true,
      modelName: 'Multi-Agent System',
      selectionTitle: 'Multi-Agent System',
      selectionDescription: 'Interact with an AI-powered multi-agent system for complex tasks, workflows, and automated assistance.',
      stateManager,
      FooterComponent: MASFooter,
      MessageEntryComponent: MessageEntry,
      docsUrl: '',
      isPreview: true,
      welcome: {
        buttons: [
          {
            title: 'What can you help me with?',
            value: 'What can you help me with?',
          },
          {
            title: 'What are my top CVEs?',
            value: 'What are my top CVEs?',
          },
        ],
      },
    };
    return configuration;
  }, [baseUrl]);

  if (loading) {
    return { manager: null, loading };
  }

  if (!isAuthenticated) {
    return { manager: null, loading: false };
  }

  return { manager, loading: false };
}

export default useMasClient;
