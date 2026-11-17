import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UserMenu } from '../user-menu/user-menu';

@Component({
  imports: [RouterLink, UserMenu],
  selector: 'app-header',
  styleUrl: './header.css',
  templateUrl: './header.html',
})
export class Header {}
