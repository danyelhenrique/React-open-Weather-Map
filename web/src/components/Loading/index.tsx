import { FaSpinner } from 'react-icons/fa';

import { LoadingContainer } from './styles';

export default function Loading() {
    return (
        <LoadingContainer role="status" aria-label="Loading">
            <FaSpinner />
        </LoadingContainer>
    );
}
