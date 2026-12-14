import React, { useMemo, useState } from 'react';

// Import configs and util modules
import { FormattedMessage, useIntl } from '../../../../util/reactIntl';
import { SHIP_FROM_ADDRESS, getProfileShippingAddress } from '../../../../util/shipping';

// Import shared components
import { H3, Modal, ShippingAddressForm } from '../../../../components';

// Import modules from this directory
import css from './ShipFromAddressModal.module.css';

/**
 * Modal that asks the seller's ship-from address. Shippo needs it for shipping rates and labels.
 * The address is validated with Shippo and saved to the seller's profile, so it's asked only once.
 *
 * @component
 * @param {Object} props
 * @param {string} props.id - Modal id
 * @param {boolean} props.isOpen - Whether the modal is open
 * @param {Function} props.onClose - Close the modal without saving
 * @param {Function} props.onSaved - Called after the address has been saved
 * @param {propTypes.currentUser} props.currentUser - The current user (saved address is prefilled)
 * @param {Function} props.onSaveShippingAddress - Validate (Shippo) and save the address.
 * Returns a promise.
 * @param {Function} props.onManageDisableScrolling - The function to disable scrolling (modal)
 * @returns {JSX.Element}
 */
const ShipFromAddressModal = props => {
  const intl = useIntl();
  const [inProgress, setInProgress] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const {
    id,
    isOpen,
    onClose,
    onSaved,
    currentUser,
    onSaveShippingAddress,
    onManageDisableScrolling,
  } = props;

  const shipFromAddress = getProfileShippingAddress(currentUser);
  const initialValues = useMemo(() => {
    const { name, phone, street1, streetNo, city, state, zip } = shipFromAddress;
    return { name, phone, street1, streetNo, city, state, zip };
  }, [shipFromAddress]);

  const handleClose = () => {
    setSaveError(null);
    onClose();
  };

  const handleSubmit = values => {
    const { name, phone, street1, streetNo = '', city, state, zip, country } = values;
    const address = { name, phone, street1, streetNo, city, state, zip, country };

    setInProgress(true);
    setSaveError(null);
    return onSaveShippingAddress({ addressType: SHIP_FROM_ADDRESS, address })
      .then(() => {
        setInProgress(false);
        onSaved();
      })
      .catch(e => {
        setInProgress(false);
        // Shippo's validation messages are shown in the form
        setSaveError(e);
      });
  };

  return (
    <Modal
      id={id}
      contentClassName={css.content}
      isOpen={isOpen}
      onClose={handleClose}
      onManageDisableScrolling={onManageDisableScrolling}
      usePortal
      closeButtonMessage={intl.formatMessage({ id: 'ShipFromAddressModal.close' })}
    >
      <H3 as="h2" className={css.title}>
        <FormattedMessage id="ShipFromAddressModal.title" />
      </H3>
      <p className={css.helper}>
        <FormattedMessage id="ShipFromAddressModal.helper" />
      </p>
      {isOpen ? (
        <ShippingAddressForm
          formId={`${id}.form`}
          initialValues={initialValues}
          onSubmit={handleSubmit}
          inProgress={inProgress}
          saveAddressError={saveError}
          submitButtonText={intl.formatMessage({ id: 'ShipFromAddressModal.saveAndContinue' })}
        />
      ) : null}
    </Modal>
  );
};

export default ShipFromAddressModal;
