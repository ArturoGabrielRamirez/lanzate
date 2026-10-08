/**
 * Legal Feature — Public API
 *
 * Export all public-facing items from the legal content feature.
 * Components, actions, services, and types are re-exported here for
 * clean imports across the application.
 */

// Actions
export { publishLegalContentAction } from './actions/publish-legal-content.action';
export { acceptTermsAction } from './actions/accept-terms.action';

// Services
export { getLegalContentService } from './services/get-legal-content.service';
export { publishLegalContentService } from './services/publish-legal-content.service';
export { acceptTermsService } from './services/accept-terms.service';

// Components
export { LegalEditForm } from './components/legal-edit-form';
export { AcceptTermsButton } from './components/accept-terms-button';

// Types
export type {
    LegalContent,
    LegalDocType,
    PublishLegalContentInput,
    LegalEditFormProps,
    AcceptTermsButtonProps,
} from './types/legal-content.types';
