import { Center, chakra, type HTMLChakraProps, Icon } from '@chakra-ui/react';
import { forwardRef } from 'react';
import { CgClose } from 'react-icons/cg';

const DeleteButtonIcon = forwardRef<HTMLButtonElement, HTMLChakraProps<'button'>>(
  function DeleteButtonIcon(buttonProps, ref) {
    return (
      <chakra.button
        type="button"
        display="inline-flex"
        alignItems="center"
        justifyContent="center"
        boxSize={11}
        color="fg.muted"
        cursor={{ base: 'pointer', _disabled: 'not-allowed' }}
        _hover={{ color: 'fg', '& > span': { bg: 'bg.subtle' } }}
        transition="color 0.3s"
        rounded="full"
        p={1}
        fontSize="xs"
        ref={ref}
        {...buttonProps}
      >
        <Center as="span" boxSize={8} rounded="full" transition="background-color 0.3s">
          <Icon as={CgClose} />
        </Center>
      </chakra.button>
    );
  },
);

export default DeleteButtonIcon;
