import { BrowserRouter } from 'react-router';
import { TestPage } from './test-page';
import { adapter } from './api';
import './styles/shining.css';

export default function Lab() {
  return (
    <BrowserRouter>
      <TestPage adapter={adapter} />
    </BrowserRouter>
  );
}
