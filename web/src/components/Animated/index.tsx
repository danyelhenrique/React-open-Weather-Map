import styled, { css, keyframes } from 'styled-components';

const animations = {
    slideInLeft: keyframes`
        from { transform: translateX(-100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    `,
    slideInRight: keyframes`
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    `,
    bounceInLeft: keyframes`
        0% { transform: translateX(-120%); opacity: 0; }
        60% { transform: translateX(12px); opacity: 1; }
        80% { transform: translateX(-4px); }
        100% { transform: translateX(0); }
    `,
};

type AnimationName = 'slideInLeft' | 'slideInRight' | 'bounceInLeft';

/** Lightweight replacement for react-animated-css (not React 19 compatible). */
const Animated = styled.div.withConfig({
    shouldForwardProp: (prop: string) => !['animationIn', 'animationInDelay'].includes(prop),
})<{ animationIn?: AnimationName; animationInDelay?: number }>`
    ${({ animationIn = 'slideInLeft', animationInDelay = 0 }) => css`
        animation: ${animations[animationIn]} 0.8s ease-out both;
        animation-delay: ${animationInDelay}ms;
    `}
    @media (prefers-reduced-motion: reduce) {
        animation: none;
    }
`;

export { Animated };
