import { ErrorScene } from './ErrorScene';
import { Moon } from './Moon';

export function Failure({ code, retry }: { code: number; retry?: () => void }) {
  return <ErrorScene code={code} retry={retry} moon={<Moon variant="full" pointerLight />} />;
}
