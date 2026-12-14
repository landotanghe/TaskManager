import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { QUEST_DB_NAME } from '../data/quest-db';
import { MoveDialog } from './move-dialog.component';

describe('MoveDialog', () => {
  it('closes with undefined when cancelled', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: QUEST_DB_NAME, useValue: `test-${crypto.randomUUID()}` }] });
    const ref = TestBed.inject(MatDialog).open(MoveDialog, { data: { kind: 'task', currentParentId: 'x' } });
    const closed = firstValueFrom(ref.afterClosed());
    ref.componentRef!.changeDetectorRef.detectChanges();
    const cancel = Array.from(document.querySelectorAll('mat-dialog-actions button')).find(
      (b) => b.textContent?.trim() === 'Cancel',
    ) as HTMLButtonElement;
    cancel.click();
    expect(await closed).toBeUndefined();
  });
});
