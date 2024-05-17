import { Component, Input, OnInit } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Result } from 'src/app/interfaces/ResponseVideos.interface';
import { DialogService, DynamicDialogRef  } from 'primeng/dynamicdialog';

@Component({
  selector: 'ngbd-modal-content',
  template: `
    <div class="modal-header ">
      <h4 class="modal-title">{{video.name}}</h4>
      <!-- <button type="button" class="btn-close" aria-label="Close" (click)="activeModal.close()"></button> -->
    </div>
    <div class="modal-body">

      <p></p>
      <div class="ratio ratio-16x9">
      <iframe width="1280" height="753" [attr.src]="this.url" title="YouTube video player" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
      </div>

    </div>
  `,
  styleUrls: ['./trailers.component.scss'],
  standalone: true,
  imports: [],
  providers: [DialogService]
})
export class NgbdModalContent implements OnInit {

  @Input() video: Result
  public url: SafeResourceUrl;
  constructor(public activeModal: DialogService, public sanitizer: DomSanitizer) { }

  ngOnInit(): void {
    this.url = this.sanitizer.bypassSecurityTrustResourceUrl('https://www.youtube.com/embed/' + this.video.key);
  }

}

@Component({
  selector: 'app-trailers',
  templateUrl: './trailers.component.html',
  standalone: true,
  providers: [DialogService],
  imports: [NgbdModalContent]
})

export class TrailersComponent {

  @Input() num;
  @Input() video: Result

  constructor(private modalService: DialogService) { }

  ref: DynamicDialogRef | undefined;

  open() {
    /* const modalRef = this.modalService.open(NgbdModalContent, { centered: true, size: 'lg' });
    modalRef.componentInstance.video = this.video; */
    this.ref = this.modalService.open( NgbdModalContent, {
      header: '',
      width: '70%',
      contentStyle: { overflow: 'auto', centered: true, size: 'lg' },
      baseZIndex: 10000,
      maximizable: true,
      modal: true
  });
  }
}
